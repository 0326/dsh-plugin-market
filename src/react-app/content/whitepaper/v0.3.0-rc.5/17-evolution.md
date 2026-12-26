---
title: 版本演进
chapter_id: evolution
slug: evolution
dsh_version: v0.3.0-rc.5
upstream_tag: dsh-v0.3.0-rc.5
upstream_commit: 42235f1263a2e7bd2e07617d27f498dcbb77a261
status: draft
verified_at: 2026-12-25
sources:
  - package.json
  - packages/core/agent/src/index.ts
  - packages/core/agent-loop/src/index.ts
  - packages/core/session/src/store.ts
  - packages/core/session-store/src/index.ts
  - packages/core/tools/src/index.ts
  - docs/upgrade-guide/v0.2.3-alpha.2/tool-registry-roots/guide.zh.md
  - packages/account/deepseek-auth/src/index.ts
  - packages/web/web-deepseek-api/src/index.ts
  - docs/upgrade-guide/v0.3.0-alpha.1/client-ui-rewind-removed/guide.zh.md
  - packages/boot/plugin-market/src/index-url.ts
  - packages/core/tool-registry-native/src/index.ts
  - packages/core/tool-registry-ptc/src/index.ts
  - packages/core/agent-loop/tests/loop.spec.ts
  - packages/boot/app-boot/src/migrate-cua.ts
  - packages/boot/app-boot/tests/profile.spec.ts
  - docs/user/guide/computer-use.zh.md
  - docs/user/guide/computer-use-mcp.zh.md
  - packages/client/ui-session-panel/src/client/SessionPanel.tsx
  - packages/client/ui-session-panel/tests/components.client.spec.tsx
  - .github/workflows/cua-helper-package-windows.yml
  - docs/upgrade-guide/v0.3.0-rc.2/cua-native-cleanup/guide.zh.md
  - docs/upgrade-guide/v0.3.0-rc.1/cua-bundle-retired/guide.zh.md
  - docs/upgrade-guide/v0.3.0-rc.2/cua-default-enabled/guide.zh.md
  - docs/upgrade-guide/v0.3.0-rc.2/chat-tools/guide.zh.md
  - docs/upgrade-guide/v0.3.0-rc.2/computer-use-skill/guide.zh.md
  - packages/bundle/web-app/presets/chat.patch.yml
  - apps/web/tests/cua-optin.e2e.ts
  - packages/computer-use/cua/src/config.ts
  - packages/computer-use/app-cast/README.zh.md
  - packages/shell/tool-bash/src/index.ts
  - packages/shell/tool-bash/README.zh.md
  - packages/shell/tool-bash/tests/tools.spec.ts
  - packages/shell/tool-pwsh/src/index.ts
  - packages/shell/tool-pwsh/README.zh.md
  - packages/shell/tool-pwsh/tests/tools.spec.ts
  - packages/client/ui-tool/src/client/tool/models/terminal-card-model.ts
  - packages/client/ui-tool/tests/terminal-card.client.spec.tsx
---
# 版本演进

> **Preview** · 从 `v0.3.0-rc.4`（`22a53e17`）迁移至 `v0.3.0-rc.5`（`42235f12`）。本轮复核 PowerShell 参数与终端超时显示差异，继承章节仍是预览。

## 从 RC.4 来：先验 PowerShell 参数与超时转后台显示

| 场景 | RC.5 行为 | 验收建议 |
| --- | --- | --- |
| 自定义模型或适配器发出只有 `command` 的标准一次性 PowerShell 调用 | 执行层接受省略 `description` 与任意字段顺序；模型 schema 仍同时要求 `description` 和 `command` | 新调用继续传简短说明；用无副作用命令回归省略说明的旧调用，并确认空白或非字符串的说明仍被拒绝。[工具入口](https://github.com/deepseek-ai/deepseek-harness/blob/42235f1263a2e7bd2e07617d27f498dcbb77a261/packages/shell/tool-pwsh/src/index.ts) · [工具回归](https://github.com/deepseek-ai/deepseek-harness/blob/42235f1263a2e7bd2e07617d27f498dcbb77a261/packages/shell/tool-pwsh/tests/tools.spec.ts) |
| 前台 Bash / PowerShell 命令超时后转入后台任务 | 结果以转入后台的提示结束，不含退出码；终端卡片退回通用输出，不推断单次退出状态 | 用超时后转后台的前台命令，检查卡片显示通用输出、不出现错误推断的退出码。[终端模型](https://github.com/deepseek-ai/deepseek-harness/blob/42235f1263a2e7bd2e07617d27f498dcbb77a261/packages/client/ui-tool/src/client/tool/models/terminal-card-model.ts) · [客户端回归](https://github.com/deepseek-ai/deepseek-harness/blob/42235f1263a2e7bd2e07617d27f498dcbb77a261/packages/client/ui-tool/tests/terminal-card.client.spec.tsx) |

[RC.5 官方发布说明](https://github.com/deepseek-ai/deepseek-harness/releases/tag/dsh-v0.3.0-rc.5) · [RC.4 → RC.5 固定源码差异](https://github.com/deepseek-ai/deepseek-harness/compare/22a53e17f6b4c38096bfa655da76c46f2f9887b3...42235f1263a2e7bd2e07617d27f498dcbb77a261)。从更早版本升级可先看 [RC.3 的固定迁移页](/whitepaper/v0.3.0-rc.3/evolution)。

## 从 RC.3 来：先验 Bash 参数和结果卡片

| 场景 | RC.4 行为 | 验收建议 |
| --- | --- | --- |
| 自定义模型或适配器发出只有 `command` 的标准一次性 Bash 调用 | 执行层接受省略 `description`；模型 schema 仍同时要求 `description` 和 `command` | 新调用继续传简短说明；用无副作用命令回归旧调用，并确认无效说明（如空白或 null）仍被拒绝。[工具入口](https://github.com/deepseek-ai/deepseek-harness/blob/42235f1263a2e7bd2e07617d27f498dcbb77a261/packages/shell/tool-bash/src/index.ts) · [工具回归](https://github.com/deepseek-ai/deepseek-harness/blob/42235f1263a2e7bd2e07617d27f498dcbb77a261/packages/shell/tool-bash/tests/tools.spec.ts) |
| 重放会话或显示终端结果 | 缺少说明时，结果的绝对 `cwd` 是客户端识别一次性 Bash 的依据；证据不足时不推断退出状态 | 分别检查带 cwd 的一次性前台结果、后台回执，以及无绝对 cwd 的通用结果。[终端模型](https://github.com/deepseek-ai/deepseek-harness/blob/42235f1263a2e7bd2e07617d27f498dcbb77a261/packages/client/ui-tool/src/client/tool/models/terminal-card-model.ts) · [客户端回归](https://github.com/deepseek-ai/deepseek-harness/blob/42235f1263a2e7bd2e07617d27f498dcbb77a261/packages/client/ui-tool/tests/terminal-card.client.spec.tsx) |

[RC.4 官方发布说明](https://github.com/deepseek-ai/deepseek-harness/releases/tag/dsh-v0.3.0-rc.4) · [RC.3 → RC.4 固定源码差异](https://github.com/deepseek-ai/deepseek-harness/compare/181d6850adc0aee018af2e4d66def7f42f23e3be...22a53e17f6b4c38096bfa655da76c46f2f9887b3)。从更早版本升级可先看 [RC.3 的固定迁移页](/whitepaper/v0.3.0-rc.3/evolution)。

## 从 RC.2 升级的既有事项：先验证默认开关、Chat 和同名 skill

| 使用场景 | RC.3 的变化 | 最小验收 |
| --- | --- | --- |
| macOS / Windows 标准 Profile 没写自动电脑操作开关 | `ui-cua.enabled` 默认变为 true；显式值仍生效，不授予 OS 或应用权限 | 如要保持关闭，在内置插件配置禁用并重启，检查标准会话不存在电脑操作工具。[官方开关指南](https://github.com/deepseek-ai/deepseek-harness/blob/42235f1263a2e7bd2e07617d27f498dcbb77a261/docs/upgrade-guide/v0.3.0-rc.2/cua-default-enabled/guide.zh.md) · [Web 回归用例](https://github.com/deepseek-ai/deepseek-harness/blob/42235f1263a2e7bd2e07617d27f498dcbb77a261/apps/web/tests/cua-optin.e2e.ts) |
| 内置 Chat 预设曾依赖额外插件工具 | Web、Desktop 和 SDK 内置 Chat 只提供可用的网页搜索与抓取；不注入常规工作目录提示 | 开新 Chat 对比第一次请求；需要其他工具用标准会话。有自定义插件列表时按官方补丁复核。[Chat 迁移指南](https://github.com/deepseek-ai/deepseek-harness/blob/42235f1263a2e7bd2e07617d27f498dcbb77a261/docs/upgrade-guide/v0.3.0-rc.2/chat-tools/guide.zh.md) · [Web 预设配置](https://github.com/deepseek-ai/deepseek-harness/blob/42235f1263a2e7bd2e07617d27f498dcbb77a261/packages/bundle/web-app/presets/chat.patch.yml) |
| 团队已有同名 `computer-use` skill | 原生提供方默认提供内置 skill；同一个注册表层中它优先于用户目录同名项，项目同名项仍优先于内置项 | 如果需保留用户级同名项，在原生提供方配置显式设置 `offerSkill: false`，并保留同一配置条目的其他设置；新建会话确认 skill 描述。[skill 迁移指南](https://github.com/deepseek-ai/deepseek-harness/blob/42235f1263a2e7bd2e07617d27f498dcbb77a261/docs/upgrade-guide/v0.3.0-rc.2/computer-use-skill/guide.zh.md) · [默认值源码](https://github.com/deepseek-ai/deepseek-harness/blob/42235f1263a2e7bd2e07617d27f498dcbb77a261/packages/computer-use/cua/src/config.ts) |
| 使用实时投屏或取消自动操作 | 预览可显示虚拟指针；版本修复了 macOS 截图目标和 Windows 取消或失败后的输入清理等问题 | 用测试应用核对预览、实际截图和取消后的输入状态；不把指针出现当成授权确认。[投屏组件](https://github.com/deepseek-ai/deepseek-harness/blob/42235f1263a2e7bd2e07617d27f498dcbb77a261/packages/computer-use/app-cast/README.zh.md) · [官方发布说明](https://github.com/deepseek-ai/deepseek-harness/releases/tag/dsh-v0.3.0-rc.3) |

从更早版本来，先读 [RC.2 固定迁移清单](/whitepaper/v0.3.0-rc.2/evolution) 处理旧 `agents`、CUA bundle 和会话面板，再按下节验收宿主与插件。[RC.2 → RC.3 固定提交差异](https://github.com/deepseek-ai/deepseek-harness/compare/3c8592f5417a5cb74e52832ac656260f3a3b58ee...181d6850adc0aee018af2e4d66def7f42f23e3be)。

## 先决定你是否需要改代码

| 你维护的代码 | 旧集成可能依赖 | 到 RC.3 的变化 | 最小验收 |
| --- | --- | --- | --- |
| CLI / 宿主 / 部署配置 | 旧 Node 或声明式 agents | 上游要求 `^24.22.3 \|\| >=26.13.1`；旧 `agents` 仅为兼容读取，忽略且不创建实例 | 在真实启动环境核对 Node；用迁移后的 Profile 启动，创建测试会话 |
| 宿主、SDK 或自定义循环 | 直接调用旧 `ctx.agentLoop` 的工厂方法，或混淆存储数据与在线实例 | 创建／恢复从 `ctx.agents` 进入；调用方持有可释放的 handle；Session Store 实现 `ctx.sessions` | 新建、恢复、监听器失败、释放各跑一次，不残留 live Agent / Session |
| Tool 或自定义执行器 | `setExecutor()`、按 Step 的 `when`、按名称查询所有定义 | 按 Scope 选 Native/PTC 根；有些定义只有程序绑定，状态型工具由提供方更新 | 同一工具过 Native 直调与 PTC 程序路径，撤下时验证不可调用 |
| 模型及 Web 集成 | 模型地址等于搜索或抓取地址 | `ctx.deepseekAuth` 共享凭据解析，但 Search / Fetch 分别选服务和计费 | 用合成文本测试三路目的地及禁用状态；不记录 Key |
| 自定义 Web UI | 旧 Rewind 扩展与界面 | 上游移除了实验性 Rewind bundle、Remote 与界面；不要与 Session 恢复混作一条 | 找出依赖旧覆盖入口的代码和测试，按指南替换再验收 |

## 推荐顺序

1. **启动前**：检查 Node、Profile 和插件组合。保存旧配置副本，先在测试 Session 验证创建、恢复和释放。[启动装配](/whitepaper/v0.3.0-rc.5/boot-config) · [Agent Core](/whitepaper/v0.3.0-rc.5/agent-core) · [Session 状态](/whitepaper/v0.3.0-rc.5/session-state)。
2. **接工具时**：同时确认注册归属和模型入口。补 Native/PTC 两条路径，再验证重复名、卸载和缺 root 的失败。[插件开发](/whitepaper/v0.3.0-rc.5/plugin-development)。
3. **接真实数据前**：分开验证模型、搜索、抓取；上线后仍按部署自己的权限和出站策略验收。[Web 能力](/whitepaper/v0.3.0-rc.5/core-capabilities) · [安全与权限](/whitepaper/v0.3.0-rc.5/security-permissions)。
4. **最后验客户端**：核对 Rewind 依赖和相关测试；若使用 Git 插件源，私有仓的访问与安装另用测试仓验证。这是上游插件市场的能力，不是本站扫描器兼容性保证。

## 固定证据与范围

- 运行时：[Agent 创建迁移指南](https://github.com/deepseek-ai/deepseek-harness/blob/42235f1263a2e7bd2e07617d27f498dcbb77a261/docs/upgrade-guide/v0.2.3-alpha.4/agent-creation-registry/guide.md) · [Node engines](https://github.com/deepseek-ai/deepseek-harness/blob/42235f1263a2e7bd2e07617d27f498dcbb77a261/package.json) · [AgentFactory / AgentHandle](https://github.com/deepseek-ai/deepseek-harness/blob/42235f1263a2e7bd2e07617d27f498dcbb77a261/packages/core/agent/src/index.ts) · [AgentLoop](https://github.com/deepseek-ai/deepseek-harness/blob/42235f1263a2e7bd2e07617d27f498dcbb77a261/packages/core/agent-loop/src/index.ts) · [SessionStore](https://github.com/deepseek-ai/deepseek-harness/blob/42235f1263a2e7bd2e07617d27f498dcbb77a261/packages/core/session/src/store.ts)。
- 插件：[根注册表迁移](https://github.com/deepseek-ai/deepseek-harness/blob/42235f1263a2e7bd2e07617d27f498dcbb77a261/docs/upgrade-guide/v0.2.3-alpha.2/tool-registry-roots/guide.zh.md) · [Tools 服务](https://github.com/deepseek-ai/deepseek-harness/blob/42235f1263a2e7bd2e07617d27f498dcbb77a261/packages/core/tools/src/index.ts) · [Git 来源入口校验](https://github.com/deepseek-ai/deepseek-harness/blob/42235f1263a2e7bd2e07617d27f498dcbb77a261/packages/boot/plugin-market/src/index-url.ts)。
- 鉴权与客户端：[DeepSeek Auth](https://github.com/deepseek-ai/deepseek-harness/blob/42235f1263a2e7bd2e07617d27f498dcbb77a261/packages/account/deepseek-auth/src/index.ts) · [Web 选路配置](https://github.com/deepseek-ai/deepseek-harness/blob/42235f1263a2e7bd2e07617d27f498dcbb77a261/packages/web/web-deepseek-api/src/index.ts) · [Rewind UI 指南](https://github.com/deepseek-ai/deepseek-harness/blob/42235f1263a2e7bd2e07617d27f498dcbb77a261/docs/upgrade-guide/v0.3.0-alpha.1/client-ui-rewind-removed/guide.zh.md)。
- [官方 Release](https://github.com/deepseek-ai/deepseek-harness/releases/tag/dsh-v0.3.0-rc.3) · [两端固定提交对比](https://github.com/deepseek-ai/deepseek-harness/compare/9c2670d3bce5275e0d1610272958121af87787bb...181d6850adc0aee018af2e4d66def7f42f23e3be)。
- 当前完成源码与文档核对；上述目标部署的真实模型、真实插件安装、持久化和出站测试未运行。保留原有独立快照与已发布版本。
