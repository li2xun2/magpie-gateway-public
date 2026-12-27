// Build magpie-gateway model entries for WorkBuddy and CodeBuddy.
// Keeps every non-magpie entry untouched; regenerates the magpie-provided set.
import { readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

const GATEWAY = 'http://127.0.0.1:3425/v1'
// 运行时从环境变量取，勿在仓库里写明文
const KEY = process.env.MAGPIE_GATEWAY_KEY || process.env.ABLATION_MAGPIE_KEY || ''
if (!KEY) {
  console.error('缺少环境变量 MAGPIE_GATEWAY_KEY / ABLATION_MAGPIE_KEY')
  process.exit(2)
}

const WB = join(homedir(), '.workbuddy', 'models.json')
const CB = join(homedir(), '.codebuddy', 'models.json')
// WSL 里的 CodeBuddy（镜像网络，同样用 127.0.0.1 访问网关）
const WSL_CB = '\\\\wsl$\\Ubuntu-24.04\\root\\.codebuddy\\models.json'

const res = await fetch(`${GATEWAY}/models`, { headers: { Authorization: `Bearer ${KEY}` } })
if (!res.ok) throw new Error(`models fetch failed: ${res.status}`)
const all = (await res.json()).data

const FAMILY_LABEL = { workbuddy: 'WorkBuddy', raccoon: '小浣熊', sub2api: 'Sub2API' }
const EFFORT_OK = new Set(['minimal', 'low', 'medium', 'high', 'xhigh', 'max'])

function efforts(m) {
  const levels = (m.supported_reasoning_levels || []).map((x) => x.effort).filter((x) => EFFORT_OK.has(x))
  return [...new Set(levels)]
}

function wrapName(m) {
  const fam = m.id.split('/')[0]
  const base = m.display_name || m.id
  return `${FAMILY_LABEL[fam] || fam} · ${base} (via Magpie)`
}

// WorkBuddy flavour: useCustomProtocol + reasoning block
function wbEntry(m) {
  const e = {
    id: m.id,
    name: wrapName(m),
    vendor: 'Custom',
    url: GATEWAY,
    apiKey: 'magpie',
    supportsToolCall: true,
    supportsImages: true,
    supportsReasoning: m.reasoning === true,
    useCustomProtocol: false,
  }
  const lv = efforts(m)
  if (e.supportsReasoning && lv.length) e.reasoning = { supportedEfforts: lv }
  e.maxInputTokens = m.context_length
  e.maxOutputTokens = m.max_output_tokens
  return e
}

// CodeBuddy flavour: no useCustomProtocol, no api (chat completions default)
function cbEntry(m) {
  const e = {
    id: m.id,
    name: wrapName(m),
    vendor: 'user',
    url: GATEWAY,
    apiKey: 'magpie',
    maxInputTokens: m.context_length,
    maxOutputTokens: m.max_output_tokens,
    supportsToolCall: true,
    supportsImages: true,
    supportsReasoning: m.reasoning === true,
  }
  const lv = efforts(m)
  if (e.supportsReasoning && lv.length) e.reasoning = { supportedEfforts: lv }
  return e
}

const isMagpie = (e) => typeof e.url === 'string' && e.url.startsWith('http://127.0.0.1:3425')

// ---- WorkBuddy: array; skip its own family (workbuddy/*) ----
const wbOld = JSON.parse(readFileSync(WB, 'utf8'))
const wbKeep = wbOld.filter((e) => !isMagpie(e))
const wbMagpie = all.filter((m) => !m.id.startsWith('workbuddy/')).map(wbEntry).sort((a, b) => a.id.localeCompare(b.id))
const wbNew = [...wbKeep, ...wbMagpie]

// ---- CodeBuddy: { models: [...] }; all families ----
const cbOld = JSON.parse(readFileSync(CB, 'utf8'))
const cbList = Array.isArray(cbOld) ? cbOld : cbOld.models
const cbKeep = cbList.filter((e) => !isMagpie(e))
const cbMagpie = all.map(cbEntry).sort((a, b) => a.id.localeCompare(b.id))
const cbNew = [...cbKeep, ...cbMagpie]

// ---- WSL CodeBuddy: same shape; the file may not exist yet ----
let wslKeep = []
try {
  const wslOld = JSON.parse(readFileSync(WSL_CB, 'utf8'))
  wslKeep = (Array.isArray(wslOld) ? wslOld : wslOld.models).filter((e) => !isMagpie(e))
} catch (e) {
  if (e.code !== 'ENOENT') throw e
}
const wslNew = [...wslKeep, ...all.map(cbEntry).sort((a, b) => a.id.localeCompare(b.id))]

const wbOut = JSON.stringify(wbNew, null, 2) + '\n'
const cbOut = JSON.stringify({ models: cbNew }, null, 2) + '\n'
const wslOut = JSON.stringify({ models: wslNew }, null, 2) + '\n'

writeFileSync(WB, wbOut, 'utf8')
writeFileSync(CB, cbOut, 'utf8')
writeFileSync(WSL_CB, wslOut, 'utf8')

const count = (arr) => {
  const by = {}
  for (const e of arr) {
    const f = e.id.includes('/') ? e.id.split('/')[0] : '(local)'
    by[f] = (by[f] || 0) + 1
  }
  return by
}

console.log('gateway models:', all.length)
console.log('WorkBuddy: kept', wbKeep.length, 'non-magpie +', wbMagpie.length, 'magpie =', wbNew.length)
console.log('  families:', JSON.stringify(count(wbNew)))
console.log('CodeBuddy: kept', cbKeep.length, 'non-magpie +', cbMagpie.length, 'magpie =', cbNew.length)
console.log('  families:', JSON.stringify(count(cbNew)))
console.log('  kept ids:', cbKeep.map((e) => e.id).join(', '))
console.log('WSL CodeBuddy: kept', wslKeep.length, 'non-magpie + magpie =', wslNew.length)
console.log('  families:', JSON.stringify(count(wslNew)))
