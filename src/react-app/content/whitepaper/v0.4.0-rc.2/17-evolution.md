---
title: 版本演进
chapter_id: evolution
slug: evolution
dsh_version: v0.4.0-rc.2
upstream_tag: dsh-v0.4.0-rc.2
upstream_commit: 29eacede0b60be1d4943f53ab40854d55a207ffd
status: draft
verified_at: 2026-12-30
sources:
  - package.json
  - packages/fs/fs/README.zh.md
  - packages/util/file-operations/README.zh.md
  - packages/util/file-operations/src/index.ts
  - docs/upgrade-guide/v0.4.0-rc.2/new-text-file-permissions/guide.zh.md
  - .agents/notes/implemented/architecture/2026-12-27-workspace-file-permissions.zh.md
  - packages/client/ui-chat/src/client/conversation-nodes/turn-tail.ts
  - packages/client/ui-chat/src/client/chat/TurnTailNodeView.tsx
  - packages/client/ui-layout/README.zh.md
  - docs/core-guidelines/frontend.zh.md
  - .github/actions/ci-results/README.md
  - packages/core/agent/src/index.ts
  - packages/core/agent-loop/src/index.ts
  - docs/upgrade-guide/v0.4.0-alpha.2/agent-loop-create/guide.zh.md
  - docs/upgrade-guide/v0.3.0-rc.4/agent-factory-start/guide.zh.md
  - docs/upgrade-guide/v0.3.0-rc.4/agent-request-finish-event/guide.zh.md
  - docs/upgrade-guide/v0.3.0-rc.4/compaction-basic-retain-keys/guide.zh.md
  - docs/upgrade-guide/v0.4.0-alpha.1/cordis-associate-colon/guide.zh.md
  - docs/upgrade-guide/v0.4.0-alpha.1/cordis-event-options/guide.zh.md
  - docs/upgrade-guide/v0.3.0-rc.4/tool-registry-selector/guide.zh.md
  - docs/upgrade-guide/v0.3.0-rc.3/workflow-ralph-removal/guide.zh.md
---
# 版本演进

> **Preview** · 从 `v0.4.0-rc.1`（`a27af8b2`）迁移至 `v0.4.0-rc.2`（`29eacede`）。对照范围为官方 Tag `dsh-v0.4.0-rc.1...dsh-v0.4.0-rc.2` 的 27 个提交。`dsh-v0.4.1-alpha.1` 等 alpha / beta / nightly 预发布不进入本快照。继承章节和图示保持预览状态。

## 先决定你是否需要改代码

| 你维护的代码 | 旧行为 | 新行为 | 开发者动作 |
| --- | --- | --- | --- |
| `write` / `apply_patch` / `ctx.fs.writeText` | POSIX 新建文本文件请求 `0600`，其他账号即使能进入目录也读不到 | 新建文本文件请求 `0644`，实际权限受写入宿主 umask 约束；替换保留目标 rwx 位 | 共享工作区按新默认可读性验收；若必须仅自己可读，启动前设 `umask 077` 或把文件放进 `0700` 目录。[权限指南](https://github.com/deepseek-ai/deepseek-harness/blob/29eacede0b60be1d4943f53ab40854d55a207ffd/docs/upgrade-guide/v0.4.0-rc.2/new-text-file-permissions/guide.zh.md) |
| 依赖 `writeBytes` 或即时消息附件的插件 | 新建二进制/附件请求 `0600` | 继续请求 `0600`，没有改成 `0644` | 不要把文本默认权限套到附件或字节写入。[FS README](https://github.com/deepseek-ai/deepseek-harness/blob/29eacede0b60be1d4943f53ab40854d55a207ffd/packages/fs/fs/README.zh.md) |
| Web Client 会话分叉 | 关闭回复之后若还有工具结果、重试或中断思考，轮次尾部分叉按钮可能不可用 | 已持久关闭且有关闭回复的轮次可在 turn-tail 分叉；`interrupted` 或没有关闭回复仍禁用 | 用手动停止且带 trailing work 的轮次确认按钮可用；崩溃中断轮次确认仍不可用。[turn-tail](https://github.com/deepseek-ai/deepseek-harness/blob/29eacede0b60be1d4943f53ab40854d55a207ffd/packages/client/ui-chat/src/client/conversation-nodes/turn-tail.ts) |
| 自定义 Web / Desktop 布局样式 | 侧栏、标题栏或窗口留白变化可能带动大范围样式重算 | 把窗口留白、Windows 标题栏和侧栏动画限制在实际变化的节点 | 插件样式不要把可继承变量或宽选择器挂到整棵对话树。[前端指南 F.2](https://github.com/deepseek-ai/deepseek-harness/blob/29eacede0b60be1d4943f53ab40854d55a207ffd/docs/core-guidelines/frontend.zh.md) |

从更早版本来，先读 [RC.1 固定迁移清单](/whitepaper/v0.4.0-rc.1/evolution)，再按本页验收。[RC.1 → RC.2 固定提交差异](https://github.com/deepseek-ai/deepseek-harness/compare/a27af8b2726eccfcbdbffc1c79b5100248bb81bc...29eacede0b60be1d4943f53ab40854d55a207ffd)。

## v0.4.0-rc.2：文件权限、分叉按钮和客户端样式范围

官方 Release 只列出两项问题修复。源码对照还包含布局/侧栏样式范围、CI 证据产物、文档和包版本号。这些都不改变 Agent 创建、Cordis 键名或压缩契约。

| 使用场景 | 变化 | 最小验收 |
| --- | --- | --- |
| 工作区新建文本 | `writeText` 在 POSIX 请求 `0644`；写入过程先以 `0600` 落盘，发布前再恢复最终权限。`umask 022` 得到 `-rw-r--r--`，`umask 077` 得到 `-rw-------` | 在写入宿主执行指南中的 `ls -l`；Windows 继续走目录继承和替换安全描述符。[共享写入实现](https://github.com/deepseek-ai/deepseek-harness/blob/29eacede0b60be1d4943f53ab40854d55a207ffd/packages/util/file-operations/src/index.ts) · [权限决策](https://github.com/deepseek-ai/deepseek-harness/blob/29eacede0b60be1d4943f53ab40854d55a207ffd/.agents/notes/implemented/architecture/2026-12-27-workspace-file-permissions.zh.md) |
| 已结束或手动停止的轮次 | `branchUnavailable` 只在没有关闭回复，或 `turn/end.reason.kind === 'interrupted'` 时为真。关闭回复后的 tool/result、retry、error 或 interrupted Think 不再单独禁用分叉 | 打开一条已关闭且后面还有工具结果的历史，确认 turn-tail 分叉可用；再打开崩溃中断轮次，确认按钮仍禁用。[TurnTail 视图](https://github.com/deepseek-ai/deepseek-harness/blob/29eacede0b60be1d4943f53ab40854d55a207ffd/packages/client/ui-chat/src/client/chat/TurnTailNodeView.tsx) |
| 布局与侧栏 | macOS 窗口留白停在对话标题行；Windows 标题栏菜单和全屏偏移收窄；隐藏的单栏侧栏在 resize 时不再重放滑动；Windows 标题栏控件留在侧栏样式范围内 | 分别在 Web、macOS、Windows 布局下开关侧栏，确认对话正文没有被无关样式重算拖住。[布局 README](https://github.com/deepseek-ai/deepseek-harness/blob/29eacede0b60be1d4943f53ab40854d55a207ffd/packages/client/ui-layout/README.zh.md) |
| 上游 CI | 工作流把测试、覆盖率、基准和门禁结果写成结构化 JSON 产物，默认保留 7 天 | 这是上游工程证据，不是产品运行时保证。[CI results](https://github.com/deepseek-ai/deepseek-harness/blob/29eacede0b60be1d4943f53ab40854d55a207ffd/.github/actions/ci-results/README.md) |

包版本从 `0.4.0-rc.1` 升到 `0.4.0-rc.2`。Node 范围仍是 `^24.22.3 || >=26.13.1`（[上游 package.json](https://github.com/deepseek-ai/deepseek-harness/blob/29eacede0b60be1d4943f53ab40854d55a207ffd/package.json)）。

## 仍需保留的 RC.1 迁移判断

若你还没完成 RC.1 升级，下面这些旧行为 / 新行为判断继续有效：创建 Agent 走 `ctx.agents.create()`；工厂实现 `AgentFactory.start`；请求结束看 `agent/request-finish`；压缩删除 `compactionRetries`；Cordis 关联键用 `:`；Preset 直接挂 Native 或 PTC 根；`workflow` / `ralph` 已移除。详见 [RC.1 演进页](/whitepaper/v0.4.0-rc.1/evolution)。

## 推荐顺序

1. **先核对本轮产品面**：新建文本文件权限、turn-tail 分叉、侧栏/布局样式范围。[安全与权限](/whitepaper/v0.4.0-rc.2/security-permissions) · [Web Client](/whitepaper/v0.4.0-rc.2/web-client)。
2. **若尚未完成 RC.1**：再改 Agent 创建、工厂 `start`、`request-finish`、Cordis 键名和压缩键。[Agent Core](/whitepaper/v0.4.0-rc.2/agent-core) · [Session](/whitepaper/v0.4.0-rc.2/session-state)。
3. **插件与 FS 消费方**：凡通过 `ctx.fs.writeText` 新建文本的插件，按新默认权限和 umask 验收。[核心能力](/whitepaper/v0.4.0-rc.2/core-capabilities) · [插件开发](/whitepaper/v0.4.0-rc.2/plugin-development)。
4. **最后做回归**：手动停止轮次可分叉；崩溃中断轮次不可分叉；`writeBytes` 仍为 `0600`。

## 如何验证，以及什么没有变化

升级验证至少覆盖：`umask 022` 下新建文本为组/其他人可读；`umask 077` 下仍为仅所有者可读写；替换已有文件不改其原权限位；已关闭且带 trailing work 的轮次可以分叉；`interrupted` 轮次不能分叉。回归时用测试工作区和测试 Session。

没有变化、继续有效的边界包括：Session Event Log 仍是持久事实层；Fork 仍从稳定前缀创建子 Session；Sandbox、Approval 与权限预设仍分层；SDK / ACP / Webhook 的接入选择方法不变；已发布白皮书快照与 Sitemap 策略不变。`0644` 不是取消 umask，也不是把附件改成全局可读。

## 固定证据与范围

- 文件权限：[升级指南](https://github.com/deepseek-ai/deepseek-harness/blob/29eacede0b60be1d4943f53ab40854d55a207ffd/docs/upgrade-guide/v0.4.0-rc.2/new-text-file-permissions/guide.zh.md) · [FS 约定](https://github.com/deepseek-ai/deepseek-harness/blob/29eacede0b60be1d4943f53ab40854d55a207ffd/packages/fs/fs/README.zh.md) · [file-operations](https://github.com/deepseek-ai/deepseek-harness/blob/29eacede0b60be1d4943f53ab40854d55a207ffd/packages/util/file-operations/README.zh.md)。
- 分叉与布局：[turn-tail](https://github.com/deepseek-ai/deepseek-harness/blob/29eacede0b60be1d4943f53ab40854d55a207ffd/packages/client/ui-chat/src/client/conversation-nodes/turn-tail.ts) · [布局](https://github.com/deepseek-ai/deepseek-harness/blob/29eacede0b60be1d4943f53ab40854d55a207ffd/packages/client/ui-layout/README.zh.md) · [样式范围](https://github.com/deepseek-ai/deepseek-harness/blob/29eacede0b60be1d4943f53ab40854d55a207ffd/docs/core-guidelines/frontend.zh.md)。
- [官方 Release](https://github.com/deepseek-ai/deepseek-harness/releases/tag/dsh-v0.4.0-rc.2) · [RC.1 至 RC.2 对比](https://github.com/deepseek-ai/deepseek-harness/compare/dsh-v0.4.0-rc.1...dsh-v0.4.0-rc.2)。
- 当前完成源码与文档核对；真实模型、插件安装、桌面授权、umask 实测和出站测试未运行。保留原有独立快照与已发布版本。
