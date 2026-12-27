// Kimi 温度修正中间件（magpie gateway middleware）
//
// 背景：Kimi 上游只接受 temperature = 1，其它值直接 400:
//   "`temperature` only 1 is allowed for this model"
// 后端 planner_service / teach_service 里硬编码了 0.3 / 0.4 / 0.45，
// 而 A 组（直连网关）脚本里已按模型名切到 1。这个中间件在路由之前把
// 所有 Kimi 请求（含路由组 group/kimi-saver）的 temperature 统一改成 1，
// 这样后端无需改 Rust 代码、也无需重编译。
//
// 装法：magpie plugin add <本文件路径>
// 卸载：magpie plugin rm <插件名>

export function onRequest(body, ctx) {
  const model = String(body?.model ?? '')
  if (/kimi/i.test(model) && body.temperature !== 1) {
    return { ...body, temperature: 1 }
  }
  return body
}
