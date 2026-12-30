---
title: 官方源码入口索引
chapter_id: appendix-source-index
slug: appendix-source-index
dsh_version: v0.4.0-rc.2
upstream_tag: dsh-v0.4.0-rc.2
upstream_commit: 29eacede0b60be1d4943f53ab40854d55a207ffd
status: draft
verified_at: 2026-12-30
sources:
  - README.zh.md
  - docs/architecture.zh.md
  - packages/README.zh.md
  - docs/capability-seams.zh.md
  - docs/testing.zh.md
  - docs/upgrade-guide/v0.4.0-rc.2/new-text-file-permissions/guide.zh.md
  - packages/fs/fs/README.zh.md
  - packages/client/ui-chat/src/client/conversation-nodes/turn-tail.ts
  - packages/client/ui-layout/README.zh.md
---

# 官方源码入口索引

> **Preview 状态**：本页包含继承稿；本轮只复核 v0.4.0-rc.1 至 v0.4.0-rc.2 影响面；继承正文和图示未逐段重审。升级先读[版本演进](/whitepaper/v0.4.0-rc.2/evolution)。


从问题进入官方资料。所有路径均相对于本页锁定的 `dsh-v0.4.0-rc.2` 提交；右侧链接会自动展开为对应 GitHub 地址。

| 问题 | 首选官方入口 |
| --- | --- |
| 产品定位、Profile 与包地图 | `README.zh.md`、`packages/README.zh.md` |
| 组合、运行时总览与层次边界 | `docs/architecture.zh.md` |
| Cordis 与启动组合 | `docs/cordis-primer.zh.md`、`packages/boot/README.zh.md`、`packages/bundle/README.zh.md` |
| Agent 生命周期与驱动 | `docs/agent-lifecycle.zh.md`、`packages/core/agent-loop/README.zh.md` |
| Session、持久化与格式 | `docs/subsystems/session.zh.md`、`docs/subsystems/persistence.zh.md` |
| 能力替换与包职责 | `docs/capability-seams.zh.md`、`packages/README.zh.md` |
| Subagent、已移除的 Workflow、Jobs、Teams | `docs/subsystems/subagent.zh.md`、`docs/upgrade-guide/v0.3.0-rc.3/workflow-ralph-removal/guide.zh.md`、`docs/subsystems/jobs.zh.md`、`docs/subsystems/agent-team.zh.md` |
| Web Client、Remote、Slots | `docs/subsystems/web-client.zh.md`、`docs/subsystems/slots.zh.md`、`docs/api-gateway.zh.md` |
| SDK、ACP、Webhook | `packages/sdk/README.zh.md`、`packages/acp/README.zh.md`、`packages/experimental/webhook/README.zh.md` |
| Sandbox、Approval 与权限预设 | `packages/sandbox/README.zh.md`、`docs/subsystems/approval.zh.md`、`docs/subsystems/permission-presets.zh.md` |
| 测试、基准与证据 | `docs/testing.zh.md`、`docs/testing.zh.md` |

| 搜索 / 抓取、凭据与选路 | [Web 子系统](https://github.com/deepseek-ai/deepseek-harness/blob/29eacede0b60be1d4943f53ab40854d55a207ffd/docs/subsystems/web.zh.md)、[选路实现](https://github.com/deepseek-ai/deepseek-harness/blob/29eacede0b60be1d4943f53ab40854d55a207ffd/packages/web/web/src/index.ts) |
| 插件升级与恢复 | [插件管理实现](https://github.com/deepseek-ai/deepseek-harness/blob/29eacede0b60be1d4943f53ab40854d55a207ffd/packages/boot/plugin-manager/src/index.ts) |
| Tool Result 实时检查 | [Trajectories 订阅](https://github.com/deepseek-ai/deepseek-harness/blob/29eacede0b60be1d4943f53ab40854d55a207ffd/packages/client/ui-trajectory/src/client/watch-tool-result.ts) |
| 本版升级与迁移 | `docs/upgrade-guide/v0.4.0-rc.2/`、`docs/upgrade-guide/v0.3.0-rc.4/`、`docs/upgrade-guide/v0.4.0-alpha.1/`、`docs/upgrade-guide/v0.4.0-alpha.2/`、`docs/upgrade-guide/v0.4.0-alpha.3/` |
| 会话内容搜索 | `docs/subsystems/session-search.zh.md` |
| 压缩检查点 | `docs/subsystems/compaction.zh.md` |
| 新建文本文件权限 | `docs/upgrade-guide/v0.4.0-rc.2/new-text-file-permissions/guide.zh.md`、`packages/fs/fs/README.zh.md`、`packages/util/file-operations/README.zh.md` |
| 轮次尾部分叉 | `packages/client/ui-chat/src/client/conversation-nodes/turn-tail.ts`、`packages/client/ui-chat/src/client/chat/TurnTailNodeView.tsx` |
| 布局与样式重算范围 | `packages/client/ui-layout/README.zh.md`、`docs/core-guidelines/frontend.zh.md` |

## 追踪原则

优先从架构文档确定层次，再进入包 README 或子系统文档确认职责，最后再查看实现与生成目录。这样可以避免把某个内部文件的偶然结构误读成跨版本承诺。
