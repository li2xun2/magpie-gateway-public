# 本机私密信息模板（复制为 secrets.local.md 后填写；该文件已被 .gitignore 排除，切勿提交）

# 网关地址（把 192.168.1.100 换成网关所在机器的局域网 IP）
网关地址（局域网）: http://192.168.1.100:3425
网关地址（本机）:   http://127.0.0.1:3425

# 网页版固定 key（User 级环境变量 MAGPIE_WEB_KEY，16 位以上字母/数字/- . _ ~）
MAGPIE_WEB_KEY=<自行设定>
网页版: http://127.0.0.1:3430/?k=<MAGPIE_WEB_KEY>

# 网关 API Key（magpie gateway-key list 查看；add 时只打印一次明文）
lan-team  sk-magpie-key-<...>
#   ID: <密钥ID>

# 上游 provider 的 key（magpie provider add 时填写）
Sub2API   sk-<...>      # 上游地址: https://sub2api.example.com/v1
DeepSeek  sk-<...>      # https://api.deepseek.com/v1

# 小浣熊本地节流覆盖（User 级环境变量，可选）
RACCOON_TPM_1MIN=1000000000000000
RACCOON_TPM_5MIN=1000000000000000
RACCOON_TPM_DAILY=1000000000000000
RACCOON_MAX_PER_5MIN=1000000
RACCOON_MAX_PER_30MIN=1000000
RACCOON_MAX_CONCURRENCY=5

# 登录态不要跨机拷贝：WorkBuddy / 小浣熊在新机重新 magpie plugin login
