---
title: 版本演进
chapter_id: evolution
slug: evolution
dsh_version: v0.4.0-rc.1
upstream_tag: dsh-v0.4.0-rc.1
upstream_commit: a27af8b2726eccfcbdbffc1c79b5100248bb81bc
status: draft
verified_at: 2026-12-27
sources:
  - package.json
  - packages/core/agent/src/index.ts
  - packages/core/agent-loop/src/index.ts
  - packages/core/tools/src/index.ts
  - packages/core/tool-registry-native/src/index.ts
  - packages/core/tool-registry-ptc/src/index.ts
  - packages/compaction/compaction-basic
  - docs/subsystems/compaction.zh.md
  - vendor/cordis/src/fiber.ts
  - vendor/cordis/src/events.ts
  - packages/llm/llm-pi-ai/package.json
  - packages/computer-use/cua/README.zh.md
  - packages/ptc-runtime/ptc-runtime-node/README.zh.md
  - packages/shell/tool-bash/src/index.ts
  - packages/shell/tool-pwsh/src/index.ts
  - packages/session/session-persistence/src/index.ts
  - docs/upgrade-guide/v0.3.0-rc.3/workflow-ralph-removal/guide.zh.md
  - docs/upgrade-guide/v0.3.0-rc.4/agent-factory-start/guide.zh.md
  - docs/upgrade-guide/v0.3.0-rc.4/agent-request-finish-event/guide.zh.md
  - docs/upgrade-guide/v0.3.0-rc.4/compaction-basic-retain-keys/guide.zh.md
  - docs/upgrade-guide/v0.3.0-rc.4/tool-registry-selector/guide.zh.md
  - docs/upgrade-guide/v0.3.0-rc.4/subagent-results/guide.zh.md
  - docs/upgrade-guide/v0.4.0-alpha.1/cordis-associate-colon/guide.zh.md
  - docs/upgrade-guide/v0.4.0-alpha.1/cordis-event-options/guide.zh.md
  - docs/upgrade-guide/v0.4.0-alpha.1/compaction-pressure-trigger/guide.zh.md
  - docs/upgrade-guide/v0.4.0-alpha.1/pi-ai-1-11-model-catalog/guide.zh.md
  - docs/upgrade-guide/v0.4.0-alpha.2/agent-loop-create/guide.zh.md
  - docs/upgrade-guide/v0.4.0-alpha.2/ptc-remove-execution-mode/guide.zh.md
  - docs/upgrade-guide/v0.4.0-alpha.2/session-search-service/guide.zh.md
  - docs/upgrade-guide/v0.4.0-alpha.3/llm-type-map-declarations/guide.zh.md
---
# 版本演进

> **Preview** · 从 `v0.3.0-rc.3`（`181d6850`）迁移至 `v0.4.0-rc.1`（`a27af8b2`）。中间经过 `v0.3.0-rc.4`、`v0.3.0-rc.5` 与 0.4.0 开发线；官方升级指南按落地版本分目录，没有单独的 `v0.4.0-rc.1` 指南目录。继承章节和图示保持预览状态。

## 先决定你是否需要改代码

| 你维护的代码 | 旧行为 | 新行为 | 开发者动作 |
| --- | --- | --- | --- |
| 宿主 / 测试创建 Agent | `ctx.agentLoop.create()` 直接返回 `Agent`；工厂实现 `createAgent` / `createFromData` / `resume` | 创建走 `ctx.agents.create()` 并返回 `AgentHandle`；自定义工厂实现 `AgentFactory.start` | 改创建入口，导入历史用 `createFromData`，恢复用 `resume`。[创建指南](https://github.com/deepseek-ai/deepseek-harness/blob/a27af8b2726eccfcbdbffc1c79b5100248bb81bc/docs/upgrade-guide/v0.4.0-alpha.2/agent-loop-create/guide.zh.md) · [工厂指南](https://github.com/deepseek-ai/deepseek-harness/blob/a27af8b2726eccfcbdbffc1c79b5100248bb81bc/docs/upgrade-guide/v0.3.0-rc.4/agent-factory-start/guide.zh.md) |
| 模型请求恢复插件 | 监听 `agent/request-error`，读 `failure` / `provider` | 每次尝试结束都派发 `agent/request-finish`；失败看 `reason.kind` 与 `reason.failure` | 先判断结束原因再决定是否 `retry`，避免成功请求被重发。[事件指南](https://github.com/deepseek-ai/deepseek-harness/blob/a27af8b2726eccfcbdbffc1c79b5100248bb81bc/docs/upgrade-guide/v0.3.0-rc.4/agent-request-finish-event/guide.zh.md) |
| 自定义压缩配置 | 较早触发；检查点后保留原始消息尾部；可设 `compactionRetries` | 推迟压缩；直接生成摘要并完整保留工具结果；默认用检查点替换已应答历史并引用近期对话 | 删除 `compactionRetries`；需要旧尾部时设 `retainTail: true`。[保留键](https://github.com/deepseek-ai/deepseek-harness/blob/a27af8b2726eccfcbdbffc1c79b5100248bb81bc/docs/upgrade-guide/v0.3.0-rc.4/compaction-basic-retain-keys/guide.zh.md) · [压力阈值](https://github.com/deepseek-ai/deepseek-harness/blob/a27af8b2726eccfcbdbffc1c79b5100248bb81bc/docs/upgrade-guide/v0.4.0-alpha.1/compaction-pressure-trigger/guide.zh.md) |
| Cordis 插件 | 关联键用 `.`；`ctx.on()` 第三参可为布尔；注入 `timer` | 关联键用 `:`；监听选项只接受 `EventOptions`；Timer 键为 `std:timer` | 改 inject / 配置键，属性访问 `ctx.remote.goals` 保持不变。[冒号键](https://github.com/deepseek-ai/deepseek-harness/blob/a27af8b2726eccfcbdbffc1c79b5100248bb81bc/docs/upgrade-guide/v0.4.0-alpha.1/cordis-associate-colon/guide.zh.md) · [事件选项](https://github.com/deepseek-ai/deepseek-harness/blob/a27af8b2726eccfcbdbffc1c79b5100248bb81bc/docs/upgrade-guide/v0.4.0-alpha.1/cordis-event-options/guide.zh.md) |
| 自定义 Preset / Profile | 用 `@deepseek-ai/dsh-agent-tool-presentation` 选择 Native/PTC | 该选择器已移除，必须直接挂载根注册表 | 按原 `config.mode` 改挂 `tool-registry-native` 或 `tool-registry-ptc`。[注册表指南](https://github.com/deepseek-ai/deepseek-harness/blob/a27af8b2726eccfcbdbffc1c79b5100248bb81bc/docs/upgrade-guide/v0.3.0-rc.4/tool-registry-selector/guide.zh.md) |
| 编排与委派 | 可用 `workflow` / `ralph`；子代理可走 `outputSchema` | 这两类工具已移除；子代理返回助手最终回复 | 单项任务改用 Subagent；读取 `result.output` 前先看 `stopReason`。[Workflow 移除](https://github.com/deepseek-ai/deepseek-harness/blob/a27af8b2726eccfcbdbffc1c79b5100248bb81bc/docs/upgrade-guide/v0.3.0-rc.3/workflow-ralph-removal/guide.zh.md) · [子代理结果](https://github.com/deepseek-ai/deepseek-harness/blob/a27af8b2726eccfcbdbffc1c79b5100248bb81bc/docs/upgrade-guide/v0.3.0-rc.4/subagent-results/guide.zh.md) |

从更早版本来，先读 [RC.3 固定迁移清单](/whitepaper/v0.3.0-rc.3/evolution)，再按本页验收。[RC.3 → RC.1 固定提交差异](https://github.com/deepseek-ai/deepseek-harness/compare/181d6850adc0aee018af2e4d66def7f42f23e3be...a27af8b2726eccfcbdbffc1c79b5100248bb81bc)。

## RC.4 与 RC.5：命令参数和后台状态

| 使用场景 | 变化 | 最小验收 |
| --- | --- | --- |
| 模型调用一次性 `bash` / `pwsh` | 模型 schema 仍要求 `description` 与 `command`；执行层接受省略 `description`，若提供则须非空白 | 用省略说明的调用确认命令仍执行；空白说明应失败。[bash 实现](https://github.com/deepseek-ai/deepseek-harness/blob/a27af8b2726eccfcbdbffc1c79b5100248bb81bc/packages/shell/tool-bash/src/index.ts) · [pwsh 实现](https://github.com/deepseek-ai/deepseek-harness/blob/a27af8b2726eccfcbdbffc1c79b5100248bb81bc/packages/shell/tool-pwsh/src/index.ts) |
| 前台命令超时转入后台 | 结果说明已转入后台任务，不再附带退出码；终端卡片退回通用输出 | 让一条命令超时，确认前台结果没有 exit code，完成后再用 `job_output` 读取 |
| 需要继续关闭自动电脑操作 | RC.3 的默认开启仍然有效；本轮另增系统键鼠请求默认允许、坐标选项改为 `normalized` | 分别核对插件开关、系统权限、应用授权和坐标参数。[系统输入指南](https://github.com/deepseek-ai/deepseek-harness/blob/a27af8b2726eccfcbdbffc1c79b5100248bb81bc/docs/upgrade-guide/v0.3.0-rc.4/cua-system-input-requests/guide.zh.md) |

[RC.4 Release](https://github.com/deepseek-ai/deepseek-harness/releases/tag/dsh-v0.3.0-rc.4) 与 [RC.5 Release](https://github.com/deepseek-ai/deepseek-harness/releases/tag/dsh-v0.3.0-rc.5) 的公开说明较短；上表同时核对了对应源码和后续仍保留的行为。

## v0.4.0-rc.1：运行时、模型和产品面

| 使用场景 | 变化 | 最小验收 |
| --- | --- | --- |
| 长会话压缩 | 默认 DeepSeek 路由约在 943,718 tokens 处压缩，旧默认约 727,040；摘要直接生成，工具结果完整保留 | 跑过阈值的会话，日志出现 `compaction/start`，检查点含 `<compacted-summary>`。[压缩子系统](https://github.com/deepseek-ai/deepseek-harness/blob/a27af8b2726eccfcbdbffc1c79b5100248bb81bc/docs/subsystems/compaction.zh.md) |
| PTC / `run_code` | 运行时统一 `scoped-repl`；`executionMode` 等旧键移除；`tools:sdk` 按工具分节列出说明、入参和 `tools.<name>` 签名 | 去掉旧执行模式配置后跑一次 `run_code`。[PTC 指南](https://github.com/deepseek-ai/deepseek-harness/blob/a27af8b2726eccfcbdbffc1c79b5100248bb81bc/docs/upgrade-guide/v0.4.0-alpha.2/ptc-remove-execution-mode/guide.zh.md) |
| Computer Use | 完整 API 与平台规则默认经 `computer-use` skill 按需加载；发布说明中的 `cua` 指这套操作面，注册名不是 `cua` | 新会话先看到加载指引，再调用 `skill({ name: "computer-use" })`。[CUA README](https://github.com/deepseek-ai/deepseek-harness/blob/a27af8b2726eccfcbdbffc1c79b5100248bb81bc/packages/computer-use/cua/README.zh.md) |
| 模型目录与默认输入 | `pi-ai` 升至 1.11.0，部分模型 ID 被移除；新 DeepSeek 模型默认启用文本和图片输入；Off 档可编辑 API 参数值 | 检查设置中的默认模型和已保存覆盖。[目录指南](https://github.com/deepseek-ai/deepseek-harness/blob/a27af8b2726eccfcbdbffc1c79b5100248bb81bc/docs/upgrade-guide/v0.4.0-alpha.1/pi-ai-1-11-model-catalog/guide.zh.md) |
| 会话搜索与辅助模型 | 侧边栏可搜标题、正文、思考和工具调用；标题/翻译/时间线可按任务选模型 | 搜索一条旧回复；核对 `auxiliary-model` 配置。[搜索指南](https://github.com/deepseek-ai/deepseek-harness/blob/a27af8b2726eccfcbdbffc1c79b5100248bb81bc/docs/upgrade-guide/v0.4.0-alpha.2/session-search-service/guide.zh.md) |
| Workspace | 一个工作区可挂多个本地目录；存储升到版本 3 | 备份 `workspace.json` 后启动，确认侧边栏工作区仍在。[环境指南](https://github.com/deepseek-ai/deepseek-harness/blob/a27af8b2726eccfcbdbffc1c79b5100248bb81bc/docs/upgrade-guide/v0.4.0-alpha.1/workspace-environment/guide.zh.md) |

`agents.create` 替代的是仍留在循环上的 `AgentLoop.create`，不是取消 `ctx.agents`。`agentCarrier` 与 `parentAgentOptionsForDelegation` 已不再导出。`SessionPersistence` 新增 `capabilities` 与 `reserveDeletion`。`workspace/session-stop` 改为携带 `sessionIds`。自定义 `MessageSourceMap` 改在 `@deepseek-ai/dsh-llm/types` 上声明。Forge 拆成 `status` / `actions` / `code` / `review` / `discussion` / `viewer`。这些都要按对应升级指南改插件，而不是只改白皮书叙述。

## 推荐顺序

1. **启动前**：检查 Node、凭据文件和 Profile。`credentials` 条目激活失败现在会让启动以退出码 1 结束。保存旧配置副本。[启动装配](/whitepaper/v0.4.0-rc.1/boot-config) · [凭据指南](https://github.com/deepseek-ai/deepseek-harness/blob/a27af8b2726eccfcbdbffc1c79b5100248bb81bc/docs/upgrade-guide/v0.3.0-rc.4/credentials-required-at-startup/guide.zh.md)。
2. **改宿主与插件**：先改 Agent 创建、工厂 `start`、`request-finish` 和 Cordis 键名/监听选项，再跑类型检查。[Agent Core](/whitepaper/v0.4.0-rc.1/agent-core) · [插件开发](/whitepaper/v0.4.0-rc.1/plugin-development)。
3. **改压缩、PTC 和工具面**：删除失效压缩键，确认 Native/PTC 根，去掉 workflow/Ralph 依赖。[Session](/whitepaper/v0.4.0-rc.1/session-state) · [编排选择](/whitepaper/v0.4.0-rc.1/subagent-workflow-jobs)。
4. **最后验产品和权限**：电脑操作 skill 加载、系统输入审批、`run_code` 提权是否沿用到程序内工具调用。[安全与权限](/whitepaper/v0.4.0-rc.1/security-permissions) · [Web Client](/whitepaper/v0.4.0-rc.1/web-client)。

## 如何验证，以及什么没有变化

升级验证至少覆盖：新建/恢复/释放 Agent；一次失败请求只在 `reason.kind` 为 `error` 或 `aborted` 时重试；压缩后工具结果仍完整；Native 直调与 PTC `run_code` 各走通一条；旧 `workflow` 工具不再出现。回归时用测试 Session，不把真实 Key 写入日志。

没有变化、继续有效的边界包括：Session Event Log 仍是持久事实层；Native/PTC 根注册表分工仍在；Sandbox、Approval 与权限预设仍分层；SDK / ACP / Webhook 的接入选择方法不变；已发布白皮书快照与 Sitemap 策略不变。电脑操作默认开启仍不等于系统授权。

## 固定证据与范围

- 运行时：[AgentFactory](https://github.com/deepseek-ai/deepseek-harness/blob/a27af8b2726eccfcbdbffc1c79b5100248bb81bc/packages/core/agent/src/index.ts) · [AgentLoop](https://github.com/deepseek-ai/deepseek-harness/blob/a27af8b2726eccfcbdbffc1c79b5100248bb81bc/packages/core/agent-loop/src/index.ts) · [Fiber.signal / task](https://github.com/deepseek-ai/deepseek-harness/blob/a27af8b2726eccfcbdbffc1c79b5100248bb81bc/vendor/cordis/src/fiber.ts) · [EventOptions](https://github.com/deepseek-ai/deepseek-harness/blob/a27af8b2726eccfcbdbffc1c79b5100248bb81bc/vendor/cordis/src/events.ts)。
- 能力：[压缩](https://github.com/deepseek-ai/deepseek-harness/blob/a27af8b2726eccfcbdbffc1c79b5100248bb81bc/packages/compaction/compaction-basic) · [PTC 运行时](https://github.com/deepseek-ai/deepseek-harness/blob/a27af8b2726eccfcbdbffc1c79b5100248bb81bc/packages/ptc-runtime/ptc-runtime-node/README.zh.md) · [pi-ai 包](https://github.com/deepseek-ai/deepseek-harness/blob/a27af8b2726eccfcbdbffc1c79b5100248bb81bc/packages/llm/llm-pi-ai/package.json) · [Node engines](https://github.com/deepseek-ai/deepseek-harness/blob/a27af8b2726eccfcbdbffc1c79b5100248bb81bc/package.json)。
- [官方 Release](https://github.com/deepseek-ai/deepseek-harness/releases/tag/dsh-v0.4.0-rc.1) · [RC.5 至 RC.1 对比](https://github.com/deepseek-ai/deepseek-harness/compare/dsh-v0.3.0-rc.5...dsh-v0.4.0-rc.1)。
- 当前完成源码与文档核对；真实模型、插件安装、桌面授权和出站测试未运行。保留原有独立快照与已发布版本。
