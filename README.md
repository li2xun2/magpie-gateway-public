# 鹊桥 · Magpie 局域网模型网关

> 公开脱敏版：文中的 IP、域名、账号、密钥均为示例或占位符（`<网关IP>`、`<KEY>` 等），按自己的环境替换即可。

> 本仓库 = 一台局域网 magpie 网关的接入文档 + 客户端模型同步脚本。网关实例名：**鹊桥**。

> 一句话：把 **WorkBuddy**、**小浣熊 Raccoon**、**Sub2API** 三个上游的 **43 个模型**，变成局域网内任何设备都能直接调用的 **OpenAI / Anthropic / Gemini 三协议兼容 API**。
> 不用装客户端登录、不用科学上网、不用各自买号 —— 填 Base URL 和 Key 就能用。

---

## 0. 当前状态：已就绪 ✅

| 项目 | 状态 |
| --- | --- |
| 局域网共享 | **已开启**（`magpie lan on`） |
| 监听地址 | `[::]:3425`（IPv4 / IPv6 全部网卡） |
| 匿名访问 | 已拒绝（实测 `HTTP 401`） |
| 可用模型 | 43 个（WorkBuddy 23 + 小浣熊 17 + Sub2API 3） |
| 已验证 | 匿名 401 ✅ / 带 Key 200 ✅ / 三协议对话 ✅ / 流式 SSE ✅ / 中文 ✅ |

> 本机（网关所在机器）的 Windows Codex、WSL Codex、DSH 三端也已接入，详见 **第 10 节**。
> 别人接入只看第 1–7 节即可。

**共享密钥（直接可用，无额度限制）**

```
sk-magpie-key-<向管理员索取>
```

> 此密钥 ID `<密钥ID>`，名称 `lan-team`，可用全部模型、全部账号、无花费上限。
> 因为不限额度，**这份文档别再往外转**。谁要新增设备，直接给他这个 Key 就行。

---

## 1. 接入信息

| 项目 | 值 |
| --- | --- |
| **Base URL** | `http://192.168.1.100:3425` |
| OpenAI 兼容前缀 | `http://192.168.1.100:3425/v1` |
| Anthropic 兼容 | `http://192.168.1.100:3425`（路径 `/v1/messages`） |
| Gemini 兼容 | `http://192.168.1.100:3425/v1beta` |
| **API Key** | `sk-magpie-key-<向管理员索取>` |
| 网络要求 | 同一个局域网（IPv4），同一网段，无需 VPN |
| 认证方式 | 请求头 `Authorization: Bearer <KEY>` |

> ⚠️ **不要用 `magpie.lan` 这个名字**。管理员机器上有个代理软件的假 IP DNS（`198.18.0.0/15`），会把任意 `*.lan` 解析到 `198.18.0.27` 这种不存在的地址。直接用 IP `192.168.1.100` 最稳。

> 新加入的同学看 [接入指南](接入指南.md) 就够了（精简版）；本文件是完整版，含管理员手册。
> 要**在另一台电脑上重建这个网关**，看 [部署指南](部署指南.md)。

---

## 2. 30 秒连通性验证

```bash
export MAGPIE_KEY="sk-magpie-key-<向管理员索取>"

# 1) 端口通不通
curl -sS -m 5 http://192.168.1.100:3425/ -o /dev/null -w "HTTP %{http_code}\n"

# 2) 拉模型列表（需要 Key）
curl -sS http://192.168.1.100:3425/v1/models \
  -H "Authorization: Bearer $MAGPIE_KEY" | head -c 400

# 3) 真正跑一次
curl -sS http://192.168.1.100:3425/v1/chat/completions \
  -H "Authorization: Bearer $MAGPIE_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "workbuddy/glm-5.3-flash",
    "messages": [{"role": "user", "content": "用一句话说明你是什么模型"}],
    "max_tokens": 100
  }'
```

第 1 步返回 `HTTP 200` 就说明网络通了；如果不是 200，跳到最后 **排错** 一节。

---

## 3. 模型清单（43 个）

模型 ID 必须**带 provider 前缀**，形如 `workbuddy/xxx`、`raccoon/xxx`。只写 `glm-5.4` 会 404。

### 3.1 WorkBuddy（23 个）— 个人 Pro 订阅

| 模型 ID | 显示名 | 上下文 | 说明 |
| --- | --- | --- | --- |
| `workbuddy/fast-model` | 快速 | 300K | 默认快档，最省积分 |
| `workbuddy/balanced-model` | 均衡 | 300K | 速度/质量折中 |
| `workbuddy/deep-model` | 极致 | 300K | 最强推理档，最贵 |
| `workbuddy/glm-5.4` | GLM-5.4 | 1M | **通用首选**，中文好 |
| `workbuddy/glm-5.3` | GLM-5.3 | 1M | 稳定通用 |
| `workbuddy/glm-5.3-flash` | GLM-5.3-Flash | 1M | **便宜快**，适合批处理 |
| `workbuddy/glm-5.3-flashx` | GLM-5.3-FlashX | 1M | Flash 增强 |
| `workbuddy/glm-5.2` | GLM-5.2 | 1M | 老版本 |
| `workbuddy/kimi-k3.1-pro` | Kimi K3.1 Pro | 1M | **代码/长文推荐** |
| `workbuddy/kimi-k3.1-pro-highspeed` | Kimi K3.1 Pro Highspeed | 1M | 同款加速通道 |
| `workbuddy/kimi-k3-2` | Kimi-K3 | 1M | Kimi 主力 |
| `workbuddy/kimi-k2.8-preview` | Kimi K2.8 Preview | 1M | 预览版 |
| `workbuddy/deepseek-v4-pro` | DeepSeek V4 Pro | 1M | **强推理** |
| `workbuddy/deepseek-v4.1-flash` | DeepSeek V4.1 Flash | 1M | 便宜快 |
| `workbuddy/minimax-m4` | MiniMax-M4 | 1M | 通用 |
| `workbuddy/minimax-m3.1-flash` | MiniMax-M3.1-Flash | 1M | 轻量 |
| `workbuddy/minimax-m3-pay` | MiniMax-M3 | 512K | 计费通道 |
| `workbuddy/step-5` | Step 5 | 1M | 阶跃星辰 |
| `workbuddy/space-bunny` | Space Bunny | 1M | — |
| `workbuddy/mimo-v2.6-pro` | Xiaomi MiMo-V2.6-Pro | 1M | 小米 |
| `workbuddy/hy4std` | Hy4 | 960K | 混元标准 |
| `workbuddy/hy4flash` | Hy4 flash | 960K | 混元快速 |
| `workbuddy/hy4flash-free` | Hy4 flash | 960K | **免费额度通道**，优先用它 |

### 3.2 小浣熊 Raccoon（17 个）— one_time_purchase 订阅

| 模型 ID | 显示名 | 上下文 | 说明 |
| --- | --- | --- | --- |
| `raccoon/raccoon-chat-ml-5-5` | Raccoon Chat (默认) | 180K | **默认对话模型** |
| `raccoon/raccoon-8c4485` | Raccoon-Work | 1M | 工作模型 |
| `raccoon/raccoon-090dd3-p` | Raccoon-Work | 1M | 工作模型增强通道 |
| `raccoon/raccoon-19b265` | Raccoon-Work-260817-A | 1M | A 版本 |
| `raccoon/raccoon-19b265-p` | Raccoon-Work-260817-A | 1M | A 版本增强通道 |
| `raccoon/raccoon-405a1c` | Raccoon-Work-260817-B | 1M | B 版本 |
| `raccoon/raccoon-405a1c-p` | Raccoon-Work-260817-B | 1M | B 版本增强通道 |
| `raccoon/sn-glm-5.4-p` | GLM-5.4 | 1M | 智谱 |
| `raccoon/sn-glm-5-3-p` | GLM-5.3 | 1M | 智谱 |
| `raccoon/sn-glm-5-3-flash-p` | GLM-5.3-Flash | 1M | 便宜快 |
| `raccoon/sn-kimi-k3-1-pro-p` | Kimi-K3.1-Pro | 1M | 代码/长文 |
| `raccoon/sn-deepseek-v4-1-flash-1017-p` | DeepSeek-V4.1-Flash-1017 | 1M | 便宜快 |
| `raccoon/sn-qwen4-max-p` | Qwen4-Max | 1M | 通义旗舰 |
| `raccoon/sn-minimax-m4-p` | MiniMax-M4 | 1M | 通用 |
| `raccoon/sn-sensenova-6-8-flash-p` | SenseNova-6.8-Flash | 256K | 商汤快速 |
| `raccoon/sn-sensenova-6-8-flash-lite-p` | SenseNova-6.8-Flash-Lite | 256K | 商汤轻量 |
| `raccoon/sn-sensenova-6-8-flash-lite` | SenseNova 6.8 Flash Lite | 256K | 轻量通道 |

### 3.3 Sub2API（3 个聊天 + 2 个画图）— `sub2api.example.com`

| 模型 ID | 显示名 | 上下文 | 说明 |
| --- | --- | --- | --- |
| `sub2api/gpt-6.2-sol` | GPT-6.2 Sol | 922K | 主力 |
| `sub2api/gpt-6.2-astra` | GPT-6.2 Astra | 922K | 备用 |
| `sub2api/gpt-6.3-astra` | GPT-6.3 Astra | 922K | 最新 |

上游其实列了 **5 个**，另外两个是画图模型：

| 画图模型 | 说明 |
| --- | --- |
| `gpt-image-2.6-flare` | 文生图 |
| `gpt-image-2.6-sunburst` | 文生图 |

**这两个不会出现在 `/v1/models` 里**（magpie 故意不把 image 模型列成聊天模型，免得客户端误选后报错），但可以直接调画图接口用：

```bash
curl -sS http://192.168.1.100:3425/v1/images/generations \
  -H "Authorization: Bearer $MAGPIE_KEY" -H "Content-Type: application/json" \
  -d '{"model":"sub2api/gpt-image-2.6-flare","prompt":"a red apple","n":1,"size":"1024x1024"}'
```

实测返回 200 + base64 图片（约 2.9MB）。上游画图端点不需要额外配置，magpie 侧已设 `media.url` + `media.api=openai`。

> ⚠️ **这个上游很不稳定**。实测账号池波动：同一分钟内 `sol` 503 而 `astra` 200，也会两个都 503 / 报 `Selected model is at capacity`。
> 它本质是把 ChatGPT 订阅账号池化转售，**有封号和「数据经第三方」风险，别把关键工作流绑在上面**。
> 配置本身没问题（请求确实到达上游并拿到规范错误），失败是上游容量问题。介意的话用 `workbuddy/*` 或 `raccoon/*` 更稳。
> 模型列表会变（`gpt-6.3-astra` 就是上游后加的），定期跑 `magpie provider refresh sub2api` 同步。

> 全部模型都支持：**流式 SSE**、**function/tool calling**、**看图（image input）**、**reasoning 思考过程**（部分模型）。
> 想省额度：优先 `workbuddy/hy4flash-free` → `workbuddy/glm-5.3-flash` → `raccoon/raccoon-chat-ml-5-5`。

---

## 4. 可用端点

| 端点 | 协议 | 用途 |
| --- | --- | --- |
| `POST /v1/chat/completions` | OpenAI Chat | 最通用，所有客户端都认 |
| `POST /v1/responses` | OpenAI Responses | 新版 API |
| `POST /v1/messages` | Anthropic | Claude Code 等 |
| `POST /v1beta/models/{model}:generateContent` | Gemini | Gemini SDK / 兼容层 |
| `POST /v1/embeddings` | OpenAI | 向量化 |
| `POST /v1/rerank` | — | 重排 |
| `POST /v1/images/generations` · `/v1/images/edits` | OpenAI | 文生图 / 改图 |
| `POST /v1/audio/transcriptions` · `/translations` · `/speech` | OpenAI | 语音转写 / 合成 |
| `POST /v1/realtime` | OpenAI Realtime | 实时语音 |
| `GET /v1/models` | OpenAI | 模型列表 |
| `GET /v1/magpie/quotas` | magpie | 各订阅剩余额度 |
| `GET /v1/magpie/usage` | magpie | 自己这个 Key 的用量与花费 |
| `GET /v1/magpie/statusline` | magpie | 一行状态摘要 |
| `GET /v1/magpie/trace` | magpie | 逐请求链路 |
| `POST /v1/magpie/native/{provider}/{path}` | — | 原生透传（高级） |
| `/mcp/magpie/*` | MCP | Web 搜索、视觉、记忆、浏览器等（给 Agent 用） |

**三种协议实测都能跑通**（同一账号同一模型，返回格式各自原生）：

```bash
# Anthropic 格式
curl -sS http://192.168.1.100:3425/v1/messages \
  -H "Authorization: Bearer $MAGPIE_KEY" \
  -H "Content-Type: application/json" \
  -d '{"model":"workbuddy/fast-model","max_tokens":32,"messages":[{"role":"user","content":"hi"}]}'

# Gemini 格式（注意模型 ID 里带 provider 前缀）
curl -sS "http://192.168.1.100:3425/v1beta/models/workbuddy/glm-5.3-flash:generateContent" \
  -H "Authorization: Bearer $MAGPIE_KEY" \
  -H "Content-Type: application/json" \
  -d '{"contents":[{"parts":[{"text":"hi"}]}]}'
```

---

## 5. 客户端配置

### 5.1 Python（OpenAI SDK）

```python
from openai import OpenAI

client = OpenAI(
    base_url="http://192.168.1.100:3425/v1",
    api_key="sk-magpie-key-<向管理员索取>",
)

resp = client.chat.completions.create(
    model="workbuddy/kimi-k3.1-pro",
    messages=[{"role": "user", "content": "写一个快排"}],
    max_tokens=1024,
)
print(resp.choices[0].message.content)
```

流式：

```python
for chunk in client.chat.completions.create(
    model="workbuddy/glm-5.3-flash",
    messages=[{"role": "user", "content": "数到 10"}],
    stream=True,
):
    if chunk.choices[0].delta.content:
        print(chunk.choices[0].delta.content, end="")
```

### 5.2 Node.js（openai）

```js
import OpenAI from "openai";

const client = new OpenAI({
  baseURL: "http://192.168.1.100:3425/v1",
  apiKey: process.env.MAGPIE_KEY,
});

const r = await client.chat.completions.create({
  model: "workbuddy/glm-5.4",
  messages: [{ role: "user", content: "hi" }],
});
console.log(r.choices[0].message.content);
```

### 5.3 Python（Anthropic SDK）

```python
from anthropic import Anthropic

client = Anthropic(
    base_url="http://192.168.1.100:3425",
    api_key="sk-magpie-key-<向管理员索取>",
)

msg = client.messages.create(
    model="workbuddy/kimi-k3.1-pro",
    max_tokens=1024,
    messages=[{"role": "user", "content": "hi"}],
)
print(msg.content[0].text)
```

### 5.4 Claude Code

```bash
export ANTHROPIC_BASE_URL="http://192.168.1.100:3425"
export ANTHROPIC_AUTH_TOKEN="sk-magpie-key-<向管理员索取>"
export ANTHROPIC_MODEL="workbuddy/kimi-k3.1-pro"
export ANTHROPIC_SMALL_FAST_MODEL="workbuddy/glm-5.3-flash"
claude
```

### 5.5 Codex CLI

Codex **0.175+ 只支持 `wire_api = "responses"`**（旧教程的 `"chat"` 会直接报 `no longer supported` 启动失败）。密钥用 `experimental_bearer_token`，**不要**同时写 `env_key`。

`~/.codex/config.toml`（默认供应商）：

```toml
model_provider = "magpie"
model = "workbuddy/glm-5.4"
model_context_window = 1000000
approval_policy = "never"
sandbox_mode = "danger-full-access"

[model_providers.magpie]
name = "Magpie"
base_url = "http://192.168.1.100:3425/v1"
wire_api = "responses"
experimental_bearer_token = "sk-magpie-key-..."
```

多模型切换用 **profile 文件** `~/.codex/<名字>.config.toml`，`codex --profile <名字>` 调用。每个 profile 要写成**自包含**（把 provider 段一起写进去），这样 `config.toml` 被别的工具（CC Switch 等）重写也不受影响：

```toml
# ~/.codex/kimi.config.toml
model_provider = "magpie"
model = "workbuddy/kimi-k3.1-pro"
model_context_window = 1000000

[model_providers.magpie]
name = "Magpie"
base_url = "http://192.168.1.100:3425/v1"
wire_api = "responses"
experimental_bearer_token = "sk-magpie-key-..."
```

> ⚠️ Codex 0.175 **已取消**「默认 profile」能力：`config.toml` 顶层的 `profile = "xxx"` 键会报 `legacy profile config is no longer supported`，环境变量 `CODEX_PROFILE` 也无效。只能靠 `--profile`，或者用 shell 的函数/别名自动补。

> 懒得手写？管理员机器上一条命令直接生成现成配置，复制粘贴即可：
> ```bash
> magpie agent config codex --gateway http://192.168.1.100:3425 --key-env MAGPIE_KEY --model workbuddy/kimi-k3.1-pro
> magpie agent config claude   --gateway http://192.168.1.100:3425 --key-env MAGPIE_KEY
> magpie agent config dsh      --gateway http://192.168.1.100:3425 --key-env MAGPIE_KEY
> ```
> 支持 `codex` / `claude` / `opencode` / `dsh` 四种。

### 5.6 DeepSeek Harness（DSH）

```yaml
# ~/.dsh/settings.yaml
llm-pi-ai:
  providers:
    magpie:
      displayName: Magpie
      apiKeyEnv: MAGPIE_KEY
      api: openai-completions
      baseURL: http://192.168.1.100:3425/v1
      models:
        - id: workbuddy/kimi-k3.1-pro
          name: Kimi K3.1 Pro · WorkBuddy
          contextWindow: 1000000
          input: [text, image]
        - id: workbuddy/glm-5.4
          name: GLM-5.4 · WorkBuddy
          contextWindow: 1000000
          input: [text, image]
```

### 5.7 GUI 客户端（Cherry Studio / Chatbox / Cline / Continue / LobeChat）

选「OpenAI 兼容 / 自定义 OpenAI」：

| 字段 | 填什么 |
| --- | --- |
| API 地址 / Base URL | `http://192.168.1.100:3425/v1` |
| API Key | `sk-magpie-key-<向管理员索取>` |
| 模型名 | 手动填 `workbuddy/glm-5.4` 这种完整 ID |
| 模型列表 | 拉取 `/v1/models`（多数客户端支持一键获取） |

> 有些客户端会自动给 Base URL 补 `/v1`，如果报 404，把地址改成 `http://192.168.1.100:3425` 再试。

---

## 6. 密钥与额度

### 6.1 额度是共享的

局域网里所有人共用管理员那两个订阅的额度，**不是无限的**。当前余额（快照，随时变）：

| 订阅 | 窗口 | 已用 | 剩余 |
| --- | --- | --- | --- |
| WorkBuddy Pro | Credits | 567.19 / 4000 | 85.8%（2027-01-10 重置） |
| WorkBuddy Pro | Extra credits | 1700 / 6869 | 75.3% |
| 小浣熊 Raccoon | 每日积分 | 0 / 853 | 100%（每日 0 点重置） |
| 小浣熊 Raccoon | 可用积分 | — | 17863 credits |

参考量级：过去 30 天 568 次调用、约 200 万 tokens，折算成本约 **$6.65**。日常问答和大模型上下文都很便宜，但**不要用它跑大规模批处理**。

### 6.2 查自己的用量

```bash
curl -sS http://192.168.1.100:3425/v1/magpie/usage \
  -H "Authorization: Bearer $MAGPIE_KEY"
```

### 6.3 密钥规则

- 目前只有一个共享 Key（`lan-team`），**不限额度、不限模型**，自用 + 自己的其他 agent 都靠它。
- 如果以后要区分人/区分 agent 对账，管理员可以再 `add` 新 Key，各自设限额（见 8.3）。
- Key 明文保存在管理员机器上，丢了用 `magpie gateway-key list` 查，或 `rotate` 换新的。
- 共享 Key 的代价是**用量分不清是谁花的**；真要对账就按人发 Key。

---

## 7. 排错

| 现象 | 原因 / 解决 |
| --- | --- |
| `Connection refused` / 连不上 | 网关进程没了，或共享被关。管理员执行 `magpie lan` 确认，需要时 `magpie lan on` |
| `HTTP 401` / `403 Forbidden` | Key 没带、带错、被 `remove` 或过期。检查 `Authorization: Bearer ...` 是否有空格问题 |
| 只能用一部分模型，别的 404 | 你的 Key 被限定了模型范围，找管理员放开 |
| `model not found` | 模型 ID 少了 provider 前缀，必须 `workbuddy/xxx` 或 `raccoon/xxx` |
| 中文输出乱码 | 客户端按 UTF-8 解码；`curl` 加 `--compressed` 或管道给 `jq` |
| 流式输出卡住不动 | 客户端要选 SSE / streaming 模式；非流式请求把 `"stream": false` |
| 响应很慢 | 模型在排队或上游限流。换 `workbuddy/glm-5.3-flash` 这类快档；看 `/v1/magpie/quotas` 是否触顶 |
| 时好时坏 | 上游订阅有速率限制；管理员可给 Key 设并发上限避免互相挤 |
| 换网段后不通 | IP 变了。管理员执行 `magpie lan` 看当前监听地址，重新确认 `192.168.0.x` |
| 连得通但报 `502 Bad Gateway` | **系统代理把你的局域网请求也劫走了**。系统代理绕过列表里若只有 `127.*`，Codex 这类工具**不认这种通配**，必须显式写 `127.0.0.1`。在「设置 → 网络 → 代理 → 请勿使用代理的地址」里加上 `127.0.0.1;192.168.1.100;<local>`，或设环境变量 `NO_PROXY=127.0.0.1,localhost,::1,192.168.*` |

---

## 8. 附录：管理员操作手册

以下命令在网关所在机器（`网关主机`）上执行。

### 8.1 开放到局域网（已完成 ✅）

```bash
magpie lan            # 看当前是否共享、监听在哪
magpie lan on         # 开放给局域网，立即生效（不需要重启）
magpie lan off        # 收回，只留 127.0.0.1
```

当前状态：`Share on local network: on`，监听 `[::]:3425`，进程 PID 24400 未重启。
开启后监听地址从 `127.0.0.1:3425` 变为全网卡，**并且强制要求 Key**，匿名请求实测返回 `401`。

### 8.2 发钥匙

```bash
magpie gateway-key add <名字>                    # 建 Key，只打印一次，抄下来发人
magpie gateway-key list                          # 看所有 Key 的状态
magpie gateway-key add <名字> --read-only        # 只读：只能查额度/用量
magpie gateway-key rotate <id>                   # 换新 Key（旧的立即失效）
magpie gateway-key remove <id>                   # 吊销
```

当前已有两个 Key：

| ID | 名称 | 用途 |
| --- | --- | --- |
| `<密钥ID-1>` | Magpie | 本机 app 自用（`lan on` 时自动生成） |
| `<密钥ID-2>` | lan-team | 局域网共享（无限制，本文档用的就是它） |

### 8.3 给 Key 上约束

```bash
# 限定能用的模型
magpie gateway-key models <id> workbuddy/* raccoon/*
magpie gateway-key models <id> workbuddy/glm-5.4 workbuddy/kimi-k3.1-pro

# 每天花费上限 2 美元
magpie gateway-key limit <id> add day --cost 2
# 每周 tokens 上限
magpie gateway-key limit <id> add week --tokens 5000000
# 看用了多少
magpie gateway-key limit <id> list

# 最多同时 4 个请求
magpie gateway-key concurrency <id> 4
# 最多 3 个会话
magpie gateway-key sessions <id> 3
```

### 8.4 临时 Key（发给人试用、会自动过期）

```bash
magpie gateway-key issue --ttl 24h --name 试用 --cost 1 --models workbuddy/glm-5.3-flash
```

### 8.5 看整体用量

```bash
magpie usage                        # 按 agent / 模型 / 订阅汇总
magpie usage --csv --last 24h       # 逐请求明细，导出 CSV 对账
magpie quota                        # 各订阅剩余额度
```

### 8.6 保活（可选）

当前网关是 `magpie serve` 前台跑的，登录后才起来。想开机自启并可远程用：

```bash
magpie daemon install --lan --addr 0.0.0.0:3425
magpie daemon status
```

---

## 9. 安全提示

局域网共享 = **同网段任何拿到 Key 的人都能消耗你的额度**。建议：

1. 每个 Key 设 `--cost` 日限额，别给无限。
2. 不用的 Key 及时 `remove`。
3. 只在可信网络（家里 / 办公室内网）开 `lan on`，不要在咖啡厅公共 Wi-Fi 下开。
4. 需要更强隔离时用 `magpie mtls on`（要求客户端证书），或配合 `magpie https on` 走 TLS。

---

## 10. 附录：网关所在机器（`网关主机`）的实际配置

> 本节记录**这台机器自己**已经配好的状态，供以后维护 / 交接用。
> 其他接入者只看第 1–7 节即可，不需要读这里。

### 10.1 三端已接入状态

| 端 | 配置文件 | 状态 |
|---|---|---|
| Windows Codex | `~\.codex\config.toml` + 8 个 profile | ✅ 默认 `workbuddy/glm-5.4` |
| WSL Codex | `~/.codex/config.toml` + 8 个 profile | ✅ 默认走 magpie |
| DSH | `~\.dsh\settings.yaml` + `profiles\desktop\cordis.patch.yml` | ✅ 43 个模型可选 |

DSH 的密钥**不放配置文件**，存在凭据库 `~\.dsh\.credentials.yaml` 的 `refs.MAGPIE_GATEWAY_KEY`（配置文件里只写 `apiKeyEnv: MAGPIE_GATEWAY_KEY` 这个引用名）。

> ⚠️ DSH 的 provider 配置**源头是 `cordis.patch.yml`**，`settings.yaml` 是它派生出来的。
> 只改 `settings.yaml` 会被覆盖；改 `cordis.patch.yml` 后约 10 秒自动同步过去。

### 10.2 已配的 8 个 Codex profile

`codex --profile <名字>` 调用，Windows 与 WSL 两侧**同名同内容**：

| profile | 模型 | 场景 |
|---|---|---|
| `glm` | `workbuddy/glm-5.4` | 通用首选（**默认**） |
| `kimi` | `workbuddy/kimi-k3.1-pro` | 代码 / 长文 |
| `flash` | `workbuddy/glm-5.3-flash` | 便宜快 |
| `wbpro` | `workbuddy/deepseek-v4-pro` | 强推理 |
| `wbfree` | `workbuddy/hy4flash-free` | 免费通道 |
| `raccoon` | `raccoon/raccoon-chat-ml-5-5` | 小浣熊默认 |
| `raccoonglm` | `raccoon/sn-glm-5-4-p` | 小浣熊 GLM |
| `qwen` | `raccoon/sn-qwen4-max-p` | 小浣熊 Qwen |

WSL 侧另有 3 个**非 magpie** 的原有 profile，未改动：`deepseek`、`deepseek-flash`、`astra`（走 sub2api / DeepSeek 官方）。

每个 profile 都是**自包含**的（自带 `[model_providers.workbuddy]` 段），所以 `config.toml` 被 CC Switch 之类的工具整体重写也不会影响 `--profile`。已实测：把 `config.toml` 换成只剩 sub2api，`--profile glm` 依然正常。

### 10.3 `codex` 裸命令默认走 magpie 的实现

Codex 0.175 **没有**「默认 profile」机制（`profile =` 顶层键报 `legacy ... no longer supported`，`CODEX_PROFILE` 环境变量无效），只能靠 shell 层自动补参数：

- **PowerShell**：`Documents\WindowsPowerShell\profile.ps1` 与 `Microsoft.PowerShell_profile.ps1`（PS7 路径 `Documents\PowerShell\` 下同名文件也已写好，本机目前只装了 PS 5.1）
- **WSL**：`~/.bashrc` 末尾的 `codex()` 函数

逻辑一致：参数里已有 `--profile` / `-p` 就原样透传，否则自动补 `--profile glm`。

> 边界：从 **cmd.exe** 或 IDE 内置终端直接调 `codex` 时 profile 不生效，会退回 `config.toml` 的默认（目前也是 magpie，但可能被 CC Switch 改）。这种情况手动敲 `codex --profile glm` 即可。

### 10.4 代理绕过（踩过的坑，务必保留）

这台机器开着系统代理 `127.0.0.1:7892`（自由猫）。**magpie 在本机，请求一旦被送进代理就会拿到 `502 Bad Gateway`**。

关键点：系统代理的绕过列表里如果只有 **`127.*` 这种通配，Codex 不认**，必须显式写 `127.0.0.1`。

已做两层防护（代理本身保持开启，不影响正常上网）：

1. **注册表** `HKCU:\Software\Microsoft\Windows\CurrentVersion\Internet Settings` → `ProxyOverride` 末尾追加了 `127.0.0.1;192.168.1.100;<local>`
2. **环境变量** `NO_PROXY` / `no_proxy` = `localhost,127.0.0.1,::1,192.168.0.0/16,10.0.0.0/8,172.16.0.0/12,*.local`（User 级；同时写进 PowerShell profile 和 WSL `.bashrc`）

> 已实测：仅靠第 1 层（注册表）即可生效，**不需要**环境变量、也不需要重启终端。

#### 国内域名也要绕过代理（2026-12-12 追加）

**症状**：WorkBuddy 客户端报 `502 Socket is closed (… -> https://wb.tencentbuddy.com)`，错误码 3007。

**原因**：自由猫是 `mode: global`（全局模式），任何走了系统代理的请求都会绕境外节点，包括**国内的腾讯域名**。
`wb.tencentbuddy.com` 解析到 `198.18.0.x`（TUN 假 IP），再配上 `http_proxy=127.0.0.1:7892`，就会被送去 VPN 绕一圈 —— 延迟高、易被掐。
同一时段 WorkBuddy 日志里 `WeixinClawBotClient pollLoop error fetch failed` 每 15 秒一条（5 秒超时），说明是**整机网络抖动**，不是单个任务的问题。

已在两层绕过列表里追加国内域名：

```
*.tencentbuddy.com  *.tencent.com  *.qq.com  *.weixin.qq.com  *.xiaohuanxiong.com
```

> 彻底的做法是把自由猫切到「规则模式」，国内域名自动直连。
> **但那会让 sub2api（sub2api.example.com）也被判成国内直连**，与我们特意设的「GPT 走 VPN」冲突（见 10.7）。
> 所以目前只做域名级绕过，不动模式。


### 10.5 备份清单

改动前的原始文件都留了备份，需要回退时直接覆盖回去。

| 备份文件 | 对应的现役文件 | 说明 |
|---|---|---|
| `~\.codex\config.toml.bak-magpie` | `~\.codex\config.toml` | 本次改动前的 Codex 配置 |
| `~\.codex\config.toml.bak-workbuddy-20261211` | 同上 | 更早一版（magpie 首次接管时） |
| `~\.codex\config.toml.bak-20261210_113440` | 同上 | 最早一版（CC Switch 时期） |
| `~\.dsh\.credentials.yaml.bak-magpie` | `~\.dsh\.credentials.yaml` | 加 `refs` 之前的凭据库 |
| `~\.dsh\profiles\desktop\cordis.patch.yml.bak-magpie` | `cordis.patch.yml` | 加 magpie provider 之前的 patch |
| `Documents\WindowsPowerShell\profile.ps1.bak-magpie2` | `profile.ps1` | 写 codex wrapper 之前 |
| `Documents\WindowsPowerShell\Microsoft.PowerShell_profile.ps1.bak-magpie2` | 同名 `.ps1` | 同上 |
| `Documents\PowerShell\*.ps1.bak-magpie2` | 同名 `.ps1` | 同上（PS7 路径） |
| `~/.bashrc.bak2` | `~/.bashrc` | 追加 codex 函数之前 |
| `~/.bashrc.bak-magpie` | 同上 | 加 `no_proxy` 之前 |
| `~/.codex/config.toml.bak-magpie` | `~/.codex/config.toml` | WSL 侧改动前 |
| `~/.codex/config.toml.bak-workbuddy-20261211` | 同上 | WSL 侧更早一版 |
| 注册表 `...\Internet Settings-BakMagpie` | `...\Internet Settings` | 改 `ProxyOverride` 之前的整键备份 |
| `~\.config\magpie\plugins\node_modules\magpie-raccoon-auth\index.mjs.bak-nothrottle` | 同目录 `index.mjs` | 去掉小浣熊本地节流之前 |
| `~\.config\magpie\limit-notices.json.bak-throttle` | `limit-notices.json` | 清冷却记录之前 |

回退示例（PowerShell）：

```powershell
Copy-Item "$env:USERPROFILE\.codex\config.toml.bak-magpie" "$env:USERPROFILE\.codex\config.toml" -Force
Copy-Item "$env:USERPROFILE\.dsh\.credentials.yaml.bak-magpie" "$env:USERPROFILE\.dsh\.credentials.yaml" -Force
Copy-Item "$env:USERPROFILE\.dsh\profiles\desktop\cordis.patch.yml.bak-magpie" "$env:USERPROFILE\.dsh\profiles\desktop\cordis.patch.yml" -Force
```

> 注意：还原 `cordis.patch.yml` 会让 DSH 同步清空 `settings.yaml` 里的 magpie provider（实测过）。若只想停用 magpie，删掉 patch 里的 `llm-pi-ai` 条目即可。

**没有备份、需要时可重新生成的东西**：8 个 Codex profile（内容见 10.2，照着写即可）、`magpie gateway-key add` 生成的密钥（丢了就 `rotate` 重新发）。

### 10.6 已去掉「小浣熊本地节流」

**现象**：报 `429 小浣熊本地节流：24 小时 token 预算不足（已用 19860989，上限 20000000）`，然后账号被冷却到第二天中午。

**这不是订阅额度用完了**（积分还剩 17449 credits），而是 magpie 的 raccoon 插件自己加的一套闸门，硬编码在
`~\.config\magpie\plugins\node_modules\magpie-raccoon-auth\index.mjs` 里，**不是设置项**。

自用场景没有意义，已全部放开：

| 常量 | 原值 | 现値 | 含义 |
|---|---|---|---|
| `DEFAULT_MAX_PER_5MIN` | 40 | 1000000 | 5 分钟调用次数 |
| `DEFAULT_MAX_PER_30MIN` | 120 | 1000000 | 30 分钟调用次数 |
| `DEFAULT_TPM_1MIN` | 1,000,000 | 1e15 | 1 分钟 token 预算 |
| `DEFAULT_TPM_5MIN` | 4,000,000 | 1e15 | 5 分钟 token 预算 |
| `DEFAULT_TPM_DAILY` | 20,000,000 | 1e15 | 24 小时 token 预算 |
| `DEFAULT_MAX_CONCURRENCY` | 2 | **5**（每账号×模型） | 同时在途调用，见下 |

这些值仍可用环境变量覆盖（`RACCOON_TPM_DAILY` 等），插件里 `positiveEnv()` 优先读 `process.env`。

#### 并发闸：从「全局 3」改成「每账号×模型 5」

**踩坑经过**：`DEFAULT_MAX_CONCURRENCY` 一度被从 2 改成 16，导致大量 502 —— 因为上游的上限远低于此。
后来改回 3 恢复稳定。但 3 太保守：不管同时用几个模型，全都挤在同一个名额里。

**上游的真实限制**（插件 README「并发闸」一节）：

> 上游第 **6** 个同时在途的模型调用回 `429 user_model_rate_limited`（**账号×模型**窗口，恢复中位数 25min），
> 而**连续撞限流正是升级到账号级风控的路径**。

注意是 **账号 × 模型** —— 不同模型各有独立窗口。所以把闸门 key 改成
`accountKey(f"{account}|{model}")`，每个「账号×模型」给 **5** 个名额（卡在 6 的下方），
不同模型的会话就不再互相排队了。

**实测（2026-12-12，`scripts/` 同级无脚本，用临时 node 脚本）**：

| 场景 | 结果 |
|---|---|
| 同模型 6 个并发 | 6/6 成功，总墙钟 5.2s（第 6 个短暂排队） |
| 跨模型 3×3 = 9 个并发 | 9/9 成功，总墙钟 6.7s（完全并行） |

**能跑多少并发**：约等于「同时用到的模型数 × 5」。
3 个模型各开 3 个任务（9 个并行）完全无压力。

**边界**：同一个模型同时超过 **6** 个就会撞上游 429，连续撞会升级成 `200109`（4 小时起）。
所以保持每模型 5 个，别调更高。确实要更多，正确做法是**加账号**（每账号有独立的窗口），不是调大这个数。

需要临时调整可用环境变量 `RACCOON_MAX_CONCURRENCY`（这是「每账号×模型」的值了，语义和以前不同）。

**重启才生效**：改完必须重启 magpie（`magpie serve` 进程），因为插件模块只加载一次，且「冷却到明天」的状态缓存在主进程内存里、还会持久化进 `limit-notices.json`。

用仓库里的脚本重启，别手写（见 10.11 的两个坑）：

```powershell
.\scripts\restart-gateway.ps1
```

重启后 `[::]:3425` 的局域网共享、网关 Key 都会自动恢复（存在 `settings.json` / `caller-keys.json`）。

> ⚠️ **风险提示（原文注释实测得出）**：触发上游风控被 ban 的是**请求频次**，不是 token 量
> （历史数据：33 分钟 208 次 → 命中 `200109`；安全值约 ≤48 次/5 分钟、≤146 次/30 分钟）。
> 现在频次闸门也放开了，**短时间内狂发请求有被上游封号的风险**。真被 ban 了就把上面 `index.mjs.bak-nothrottle` 还原、把两个 `MAX_PER_*` 调回 40/120。
>
> ⚠️ **`magpie plugin update` 或重装插件会覆盖 `index.mjs`**，节流会回来，需要重新改。

### 10.7 让 GPT（Sub2API）走 VPN，国内订阅保持直连

**需求**：Sub2API 的 GPT 从本地 ISP 出口访问会被限流，必须走 VPN 出口。

**关键事实**：magpie 是 Go 程序，**不读 Windows 系统代理（注册表 / WinINET）**。只有显式设置 `proxy` 它才会走代理。
所以即使自由猫开着系统代理，magpie 到 `sub2api.example.com` 依然是真直连，对端看到的是 ISP 真实 IP。

已配置（`magpie settings` 持久化在 `~\.config\magpie\settings.json`）：

| 设置 | 值 | 作用范围 |
|---|---|---|
| `proxy` | `http://127.0.0.1:7892` | magpie **核心** provider（`sub2api` 等自建供应商） |
| `pluginProxy` | 空 | 插件型 provider（`workbuddy`、`raccoon`），保持直连 |

即：GPT 走 VPN，WorkBuddy / 小浣熊走国内直连。实测三条通道全部 200。

验证方法（证明设置真的生效）：

```powershell
$exe = Join-Path $env:LOCALAPPDATA 'Programs\magpie\magpie.exe'
& $exe settings set proxy 'http://127.0.0.1:1'      # 指向死端口
# 此时 sub2api 请求立刻 502
& $exe settings set proxy 'http://127.0.0.1:7892'   # 指回真代理
# 恢复 200
```

改完不用重启 magpie，设置即时生效。

> 注意：自由猫当前是 `mode: global`（全局模式）。若切到**规则模式**，需在规则里确认
> `sub2api.example.com` 走代理而非直连，否则可能被规则改回直连。
> 自由猫的配置（`profiles\999999.yaml`）是加密的，规则只能在它自己的界面里改。

### 10.8 WorkBuddy / CodeBuddy 接入

两个客户端都用 `models.json` 挂自定义模型，但**顶层结构不同**：

| 客户端 | 文件 | 顶层结构 | 已配数量 |
|---|---|---|---|
| WorkBuddy | `~\.workbuddy\models.json` | **数组** `[ {...} ]` | 20 个 |
| CodeBuddy（Windows） | `~\.codebuddy\models.json` | **对象** `{ "models": [ {...} ] }` | 46 个 |
| CodeBuddy（WSL） | `~/.codebuddy/models.json`（Ubuntu-24.04 内） | **对象** 同上 | 43 个 |

分配原则：**只加「不是它自己」的模型**。

- **WorkBuddy** = 小浣熊 17 + Sub2API 3 = 20。不含 `workbuddy/*`（那是它自己的订阅，绕一圈回来没意义）。
- **CodeBuddy（Windows）** = 全部 43 个（`workbuddy/*` 23 + `raccoon/*` 17 + `sub2api/*` 3）+ 保留原有 3 个本地条目（2 个直连 Sub2API、1 个 `127.0.0.1:7867` 本地服务）= 46。
- **CodeBuddy（WSL）** = 全部 43 个，原本没有 `models.json`，是新建的（目录里其他文件如 `settings.json`、`codebuddy.db` 未改动）。

WSL 里同样用 `http://127.0.0.1:3425/v1`（镜像网络下 `127.0.0.1` 与 Windows 共用），`apiKey` 写 `magpie` 即可。已实测 WSL 内直接调用返回 200。

公共字段：

```json
{
  "url": "http://127.0.0.1:3425/v1",
  "apiKey": "magpie",
  "maxInputTokens": 1000000,
  "maxOutputTokens": 100000,
  "supportsToolCall": true,
  "supportsImages": true,
  "supportsReasoning": true
}
```

差异点：WorkBuddy 需要 `"vendor": "Custom"` + `"useCustomProtocol": false`；CodeBuddy 用 `"vendor": "user"` 且**不写** `api` 字段（默认走 chat completions）。带 reasoning 等级的 25 个模型会额外带 `reasoning.supportedEfforts`。

**重新生成**：网关模型有增删后，跑一次同步脚本即可（幂等，保留非 magpie 条目，一次写三处）：

```powershell
node scripts/sync-models.mjs
```

**注意**：

- 两个 App **必须完全重启**（含托盘退出）才会重新读 `models.json`；WSL 里的 CodeBuddy 同理。
- App 运行期间改文件有被回写覆盖的风险，稳妥做法是先退出 App 再跑脚本再打开。
- 备份：`models.json.bak-magpie-<时间戳>`（Windows 两个目录各一份；WSL 若有旧文件则 `models.json.bak-magpie`）。

### 10.9 小浣熊登录态失效了怎么办

**症状**：`401 小浣熊登录态已过期且没有 refreshToken，请重新登录`，`magpie providers` 里显示 `○ Signed in is signed out`。

**根因**：小浣熊签发的是 **IAM token**（JWT `iss` 以 `/iam` 结尾），**不可续期** —— 插件实测过，拿它调 `/api/web/auth/v1/refresh`，服务端原样返回同一张 JWT，有效期一点不延长。而且 magpie 存的 `refresh` 就是空字符串。所以**任何一次重新登录都会把旧会话作废**，magpie 手里那张没到期的 token 立刻 401，且无法自动恢复。

**重新登录的关键坑**：直接用 `magpie plugin login raccoon` 走网页登录时，授权成功后页面会跳 `office-raccoon://auth/callback?code=…`，而**本机装了官方客户端，回调会被它抢走并立刻兑换**（授权码一次性），magpie 永远拿不到。

**解法：临时接管协议处理器（已验证可行）**

```powershell
$key = 'HKCU:\Software\Classes\office-raccoon\shell\open\command'

# 1) 备份原命令
$orig = (Get-ItemProperty $key).'(default)'
[IO.File]::WriteAllText("$env:TEMP\raccoon-protocol-backup.txt", $orig)

# 2) 写抓取脚本
$cmd = "$env:TEMP\raccoon-capture.cmd"
"@echo off`r`necho `"%~1`">`"$env:TEMP\raccoon-callback.txt`"" | Set-Content $cmd -Encoding ASCII

# 3) 临时改指向
Set-ItemProperty $key -Name '(default)' -Value "`"$cmd`" `"%1`""

# 4) 打开授权页，扫码登录并点「授权」（浏览器弹窗要求打开脚本时点允许）
Start-Process "https://xiaohuanxiong.com/code/authorize?login_source=desktop&appname=%E5%8A%9E%E5%85%AC%E5%B0%8F%E6%B5%A3%E7%86%8A%E5%AE%A2%E6%88%B7%E7%AB%AF&state=$(New-Guid)"

# 5) 从 $env:TEMP\raccoon-callback.txt 读出 code，喂给插件
"1`n<复制出来的 code>`n" | magpie plugin login raccoon --no-open

# 6) 立刻还原协议处理器
Set-ItemProperty $key -Name '(default)' -Value $orig
```

**登录后可能出现的副作用：magpie 里多出一个账号**

重新登录会创建**新的账号记录**（如 `raccoon#abc123`），旧的失效记录仍留在 `~\.config\magpie\logins.json` 和 `plugin-auth.json` 里，导致 `providers` 一直显示 `! couldn't list its models: HTTP 401`（聊天却能通，因为路由会落到新账号）。清理：

```powershell
# 备份后删掉 logins.json 里带 "lapsed" 的那条，以及 plugin-auth.json 里旧的 "raccoon" 键
# 然后重启 magpie
Get-Process -Name 'magpie-windows-amd64' | Stop-Process -Force
Start-Process (Join-Path $env:LOCALAPPDATA 'Programs\magpie\magpie.exe') -ArgumentList 'serve' -WindowStyle Hidden
```

清理后 `providers` 显示 `● signed in`、`provider refresh raccoon` 返回 `✓ 17 models`，即恢复正常。

> 实测记录：2026-12-12 用此流程恢复，token 的 `jti`/`exp` 未变（服务端重新激活了同一会话），聊天与目录接口均恢复。




### 10.10 小浣熊长任务实践（ECONNRESET 与重试）

**现象**：长任务跑到一半突然失败，报 `502`，原始错误是：

```
小浣熊 Raccoon: ECONNRESET: The socket connection was closed unexpectedly
— xiaohuanxiong.com or something on the way there (a proxy, VPN or firewall)
closed the connection before it answered
```

客户端常跟着一句「失败，且无其他可问」。

**结论：不是封号，也不是登录失效。** 是上游（xiaohuanxiong.com）把跑太久的连接直接掐断。所有失败都发生在耗时 100~180 秒的请求上，属于网关侧的连接回收行为，与账号状态无关。

#### 实测数据（2026-12-12 全天）

| 模型 | 成功 | 失败 | 成功率 | 平均成功耗时 |
|---|---|---|---|---|
| `raccoon/sn-qwen4-max-p` | 212 | 0 | 100% | 122s |
| `raccoon/sn-minimax-m4-p` | 203 | 2 | 99% | 73s |
| `raccoon/sn-kimi-k3-1-pro-p` | 196 | 0 | 100% | 93s |
| `raccoon/sn-glm-5-4-p` | 190 | 1 | 99% | 76s |
| `raccoon/sn-deepseek-v4-1-flash-1017-p` | 150 | 0 | 100% | **13s** |
| `raccoon/raccoon-chat-ml-5-5` | 2 | 0 | 100% | 4s |

**尝试级失败 115 次，请求级失败只有 3 次** —— 差值是 magpie 在请求内部自动重试（1s / 2s / 2s 退避）消化掉的。所以看到 `ECONNRESET` 不必惊慌，先看最终结果。

#### 配套配置（已设，不要随意改回默认）

```powershell
magpie provider set raccoon patience=2m   # 失败后先自己等再问同一供应商，不立刻甩错给客户端
magpie provider rest-cap raccoon off      # 502 这类"没说原因的失败"不给账号打休息标记
```

默认 `rest-cap` 是 10 分钟：**一次 502 就能让账号歇 10 分钟**，对需要连续跑的长任务非常不友好。设成 `off` 后下一个请求立刻重连。

> 注意：`patience` 的官方语义是「busy 或 briefly rate limited 时重试」，ECONNRESET 是否算在内无法从文档确认。真正确定起作用的是 `rest-cap=off`。

#### 长任务的模型选择顺序

1. **`sn-deepseek-v4-1-flash-p`** —— 平均 13 秒，100% 成功，最快但能力偏弱
2. **`sn-kimi-k3-1-pro-p`** —— 平均 93 秒，100% 成功，长上下文强
3. **`sn-qwen4-max-p`** —— 平均 122 秒但零失败（靠重试救回 51 次）
4. 避开 **`sn-glm-5-4-p`** —— 当天唯一出现「重试全部用完」的模型

另外 **`effort` 从 `high` 降到 `medium`** 能明显缩短单轮耗时，撞 reset 的概率同步下降。超长任务建议拆成多轮，而不是单轮硬扛。

#### 自查命令

```powershell
node scripts/raccoon-stats.mjs              # 今天
node scripts/raccoon-stats.mjs 2026-12-12   # 指定日期
```

脚本读 `<magpie 配置目录>/routing/<日期>.jsonl`（默认 `%USERPROFILE%\.config\magpie`，可用 `MAGPIE_CONFIG` 覆盖），按模型聚合请求级与尝试级成功率。

#### 一个不要做的操作

插件给上游声明 `X-Stainless-Read-Timeout: 600.0`（10 分钟）—— 这是**刻意模仿官方客户端**的指纹（见 `magpie-raccoon-auth/README.md` 的风控章节）。把它改大会偏离官方客户端特征、增加被风控识别的风险，**不建议动**。真要缓解长任务断连，用上面「降 effort / 拆轮 / 换模型」的办法。

---

### 10.11 图形化界面（magpie web）

magpie 有三种界面：桌面 App（`magpie`）、托盘面板（`magpie panel`）、**浏览器版**（`magpie web`）。这台机器用的是浏览器版，因为它能和 headless 的 `serve` 共存。

#### 当前状态

| 项 | 值 |
|---|---|
| 地址 | `http://127.0.0.1:3430/?k=<MAGPIE_WEB_KEY>` |
| 网关 | `serve` 进程拥有 `[::]:3425`，网页只读 |
| 密钥 | `MAGPIE_WEB_KEY=<MAGPIE_WEB_KEY>`（User 级环境变量，**链接固定不变**） |

启动：

```powershell
$env:MAGPIE_WEB_KEY = '<MAGPIE_WEB_KEY>'   # 固定 key，不设则每次启动都换
magpie web --no-open                           # --no-open：不自动开浏览器
```

网页进程启动时会自己说明它和网关的关系：

> the gateway on `http://127.0.0.1:3425` is served by another magpie; this page shows the same settings and accounts, **and serves the gateway once that one stops**

#### ⚠️ 两个必须知道的坑（都踩过）

**坑 1：按进程名杀会把网页版一起杀掉**

`magpie web` 和 `magpie serve` 是**同一个可执行文件**的两个子命令，进程名都是 `magpie-windows-amd64.exe`。所以：

```powershell
# ❌ 不要这样：会把网页版界面一起杀掉
Get-Process -Name 'magpie-windows-amd64' | Stop-Process -Force
```

2026-12-12 就是这么把网页版弄丢的。

**坑 2：只杀 serve 也不行 —— web 会接管网关**

serve 一停，web 会立刻抢占 3425 并变成 `role=web`。之后**你关掉网页，网关就跟着停了**，所有客户端全断。

#### 正确的重启方式

```powershell
.\scripts\restart-gateway.ps1
```

脚本做的事：停掉全部 magpie 进程 → **先起 serve**（拥有网关）→ 等待 3425 就绪 → **再起 web**（只读页面，固定 key）→ 打印最终拓扑。
最后会校验 `role` 必须是 `serve`，不是就提示重跑。

> 重启后浏览器里的页面需要**手动刷新一次**，地址不变。

#### 其他说明

- 网页默认只绑 `127.0.0.1`，**只有本机能打开**。要局域网访问加 `--lan`（会带上该轮生成的 key）。
- 关掉网页**不影响网关**（前提是 `role=serve`）。只有 serve 停了 web 才会接管。
- Windows PowerShell 5.1 读**无 BOM 的 UTF-8 `.ps1`** 会按 GBK 解析导致中文乱码报错，仓库里的 `.ps1` 都存成 **UTF-8 with BOM**。

---

### 10.12 Kimi 温度中间件（temperature=1）

**背景**：Kimi 上游只接受 `temperature = 1`，其它值直接 400：

```
`temperature` only 1 is allowed for this model
```

日志/审计部分（Rust 的 `planner_service.rs` 硬编码 0.3、`teach_service.rs` 硬编码 0.4 / 0.45）
发出去会被拒。之前 WorkBuddy 通道不挑，换到小浣熊就 400 了。

**解法**：magpie 的网关中间件，在路由之前把所有 Kimi 请求的 `temperature` 改成 1，
不用改后端、不用重编译。

`scripts/kimi-temperature.middleware.js`：

```js
export function onRequest(body, ctx) {
  const model = String(body?.model ?? '')
  if (/kimi/i.test(model) && body.temperature !== 1) {
    return { ...body, temperature: 1 }
  }
  return body
}
```

装法（已装，记录在 `~\.config\magpie\plugins.json`）：

```powershell
magpie plugin add D:\magpie-gateway\scripts\kimi-temperature.middleware.js
```

实测：`raccoon/sn-kimi-k3-1-pro-p` 带 `temperature=0.3` → **200**（原来 400）；
`group/kimi-saver` 同样 200；非 Kimi 模型不受影响（0.3 照常透传）。

不想要了：`magpie plugin rm` 掉这个插件即可。

---

*文档基于 magpie `0.1.6009` 实测生成 · 网关地址 `http://192.168.1.100:3425` · 43 个模型 / 3 个上游*
*最后更新：2026-12-12 · 含 Codex 0.175 适配、代理绕过、Sub2API 接入、WorkBuddy/CodeBuddy 接入、小浣熊登录态与长任务实践、并发闸与图形界面*
