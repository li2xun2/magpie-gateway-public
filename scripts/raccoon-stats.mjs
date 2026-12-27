// raccoon 每日成功率统计：按模型聚合 magpie 的路由日志。
//
// 用法：
//   node scripts/raccoon-stats.mjs            # 今天
//   node scripts/raccoon-stats.mjs 2026-12-12 # 指定日期
//
// 日志位置：<magpie 配置目录>/routing/<日期>.jsonl
// magpie 配置目录默认 %USERPROFILE%\.config\magpie，可用 MAGPIE_CONFIG 覆盖。
//
// 口径说明：
//   - 请求级：一条日志就是一个客户端请求，status 是最终结果（magpie 重试后的）
//   - 尝试级：请求内部的每一次上游调用，一次请求可能有多次（502 重试后再成功）
//   所以「尝试级失败很多、请求级失败很少」是正常现象，说明重试在起作用。

import { createReadStream, existsSync } from 'node:fs'
import { createInterface } from 'node:readline'
import { homedir } from 'node:os'
import { join } from 'node:path'

const CONFIG = process.env.MAGPIE_CONFIG || join(homedir(), '.config', 'magpie')
const PROVIDER = process.argv[3] || 'raccoon'
const date = process.argv[2] || new Date().toISOString().slice(0, 10)
const file = join(CONFIG, 'routing', `${date}.jsonl`)

if (!existsSync(file)) {
  console.error(`没有找到路由日志：${file}`)
  console.error('（当天没有任何请求，或者日期写错了）')
  process.exit(1)
}

const byModel = new Map()
const attemptErrors = new Map()
let requests = 0
let attempts = 0

const rl = createInterface({ input: createReadStream(file, 'utf8'), crlfDelay: Infinity })

for await (const line of rl) {
  if (!line.trim()) continue
  let row
  try {
    row = JSON.parse(line)
  } catch {
    continue
  }
  if ((row.provider || '') !== PROVIDER) continue

  requests++
  const model = row.model || '(unknown)'
  const agg = byModel.get(model) || { ok: 0, fail: 0, cancel: 0, tries: 0, okMs: [] }
  agg.tries += (row.tries || []).length
  attempts += (row.tries || []).length

  if (row.status === 200) {
    agg.ok++
    agg.okMs.push(row.ms || 0)
  } else if (row.status === 499 || row.canceled) {
    agg.cancel++
  } else {
    agg.fail++
  }
  byModel.set(model, agg)

  for (const t of row.tries || []) {
    if (t.status === 200) continue
    const key = `${model} | ${t.status} | ${String(t.error || '').slice(0, 70)}`
    attemptErrors.set(key, (attemptErrors.get(key) || 0) + 1)
  }
}

const pct = (a, b) => (b ? ((a / b) * 100).toFixed(0) + '%' : '-')
const secs = (ms) => (ms ? Math.round(ms / 1000) + 's' : '-')

console.log(`日期 ${date} · 供应商 ${PROVIDER}`)
console.log(`请求 ${requests} 次，上游尝试 ${attempts} 次\n`)

console.log('模型                                 成功  失败  取消  成功率  平均成功耗时')
for (const [model, e] of [...byModel.entries()].sort((a, b) => b[1].ok + b[1].fail - (a[1].ok + a[1].fail))) {
  const done = e.ok + e.fail
  const avg = e.okMs.length ? e.okMs.reduce((x, y) => x + y, 0) / e.okMs.length : 0
  console.log(
    `${model.padEnd(34)} ${String(e.ok).padStart(5)} ${String(e.fail).padStart(5)} ${String(e.cancel).padStart(5)} ` +
      `${pct(e.ok, done).padStart(7)} ${secs(avg).padStart(9)}`,
  )
}

const failed = [...byModel.values()].reduce((n, e) => n + e.fail, 0)
console.log(`\n请求级：成功 ${requests - failed - [...byModel.values()].reduce((n, e) => n + e.cancel, 0)}，失败 ${failed}`)
console.log(`尝试级失败 ${[...attemptErrors.values()].reduce((a, b) => a + b, 0)} 次 —— 多数已被重试消化`)

if (attemptErrors.size) {
  console.log('\n错误分布（尝试级）：')
  for (const [k, v] of [...attemptErrors.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10)) {
    console.log(`  ${String(v).padStart(3)} 次  ${k}`)
  }
}
