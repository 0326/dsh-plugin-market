---
title: DSH 全貌
chapter_id: overview
slug: overview
dsh_version: v0.4.0-rc.2
upstream_tag: dsh-v0.4.0-rc.2
upstream_commit: 29eacede0b60be1d4943f53ab40854d55a207ffd
status: draft
verified_at: 2026-12-30
sources:
  - README.zh.md
  - docs/architecture.zh.md
  - packages/README.zh.md
  - package.json
  - packages/core/agent/src/index.ts
  - packages/core/tools/src/index.ts
  - packages/account/deepseek-auth/src/index.ts
  - packages/fs/fs/README.zh.md
  - packages/util/file-operations/README.zh.md
  - docs/upgrade-guide/v0.4.0-rc.2/new-text-file-permissions/guide.zh.md
  - packages/client/ui-chat/src/client/conversation-nodes/turn-tail.ts
---

# DSH 全貌

> **Preview 状态**：本页包含继承稿；本轮只复核 v0.4.0-rc.1 至 v0.4.0-rc.2 影响面；继承正文和图示未逐段重审。升级先读[版本演进](/whitepaper/v0.4.0-rc.2/evolution)。

## v0.4.0-rc.2：先核对文件权限和会话分叉

- POSIX 上 `write`、`apply_patch` 以及 `ctx.fs.writeText` 新建文本文件改为请求 `0644`，实际权限仍受写入宿主 umask 约束。`writeBytes` 与即时消息附件继续请求 `0600`。见[安全与权限](/whitepaper/v0.4.0-rc.2/security-permissions)和[升级指南](https://github.com/deepseek-ai/deepseek-harness/blob/29eacede0b60be1d4943f53ab40854d55a207ffd/docs/upgrade-guide/v0.4.0-rc.2/new-text-file-permissions/guide.zh.md)。
- 已持久关闭的轮次，即使关闭回复之后还有工具结果或中断思考，轮次尾部也可以分叉。崩溃中断（`interrupted`）或没有关闭回复的轮次仍不可分叉。见[Web Client](/whitepaper/v0.4.0-rc.2/web-client)和[Session](/whitepaper/v0.4.0-rc.2/session-state)。
- 侧栏、布局和 Windows 标题栏把样式重算收窄到实际变化的区域；这是客户端性能边界，不改变 Host 权威状态。见[Web Client](/whitepaper/v0.4.0-rc.2/web-client)。

## v0.4.0-rc.1：升级先确认运行时入口

- 创建 Agent 走 `ctx.agents.create()`，自定义工厂实现 `AgentFactory.start`；不要再调用 `ctx.agentLoop.create()`。见[Agent Core](/whitepaper/v0.4.0-rc.2/agent-core)。
- 压缩更晚触发，检查点替换已应答历史并保留完整工具结果。自定义压缩键要按升级指南改。见[Session](/whitepaper/v0.4.0-rc.2/session-state)。
- `workflow` / `ralph` 工具已移除；多项协调改由调用方编排 Subagent。见[编排选择](/whitepaper/v0.4.0-rc.2/subagent-workflow-jobs)。
- Computer Use 完整说明默认经 `computer-use` skill 按需加载；开启仍不是系统授权。见[客户端边界](/whitepaper/v0.4.0-rc.2/web-client)和[升级清单](/whitepaper/v0.4.0-rc.2/evolution)。

## 从 RC.3 升级，先确认哪条边界受影响

- **维护宿主、SDK 或自定义 Profile**：先改 Agent 创建与工厂接口，再测 Session 恢复、Fork 和删除。[Agent Core](/whitepaper/v0.4.0-rc.2/agent-core) · [Session](/whitepaper/v0.4.0-rc.2/session-state)。
- **开发插件**：Cordis 关联键改用 `:`，`ctx.on()` 只接受 `EventOptions`；Preset 直接挂载 Native 或 PTC 根。[组合模型](/whitepaper/v0.4.0-rc.2/composition) · [插件开发](/whitepaper/v0.4.0-rc.2/plugin-development)。
- **接入企业数据**：继续分开检查模型、搜索和抓取；辅助模型与主模型可能走不同计费路由。[核心能力](/whitepaper/v0.4.0-rc.2/core-capabilities)。

目标上游锁定为 `29eacede`。Node 版本范围是 `^24.22.3 || >=26.13.1`（[上游 package.json](https://github.com/deepseek-ai/deepseek-harness/blob/29eacede0b60be1d4943f53ab40854d55a207ffd/package.json)）。升级执行顺序及验收条件见 [版本演进](/whitepaper/v0.4.0-rc.2/evolution)。

DeepSeek Harness（DSH）是一个开源 Agent Harness。它建立在 Cordis 之上，产品能力通过插件组合形成；模型适配器、Tool Registry、Session Log、Agent Loop 等都处在可替换的插件树中。

> 当前预览：`dsh-v0.4.0-rc.2`（`29eacede`）；最后已发布版仍为 `v0.1.5-rc.2`。

## 本白皮书的特点

这套白皮书只使用 DSH 官方源码、官方文档与官方 Release 作为事实依据，不采纳社区二次解释。每个版本是一套完整快照，切换版本时正文、目录、图和源码链接一起切换，不把不同版本内容混在同一页面。

内容按“全貌 → 运行机制 → 模块边界 → 扩展接口 → 源码入口”组织。目标不是复制 API Reference，而是帮助开发者先确定一个能力在 DSH 中属于哪个层、由谁拥有、运行时如何经过它，再进入官方源码。

## 一张图看清 DSH

```mermaid id=overview-platform
flowchart TB
  Composition[组合层\nProfile · Bundle · Patch] --> Tree[Plugin Tree / Cordis Context]
  Tree --> Core[Agent Core\nSession · Prompt · Tools · Agent Loop]
  Tree --> Capabilities[Capability Seams\nLLM · FS · Shell · Web · Skill · Sandbox]
  Tree --> Platform[产品接入层\nHost · Client · SDK · ACP · Webhook]
  Core --> Log[持久 Session Log]
  Capabilities --> Core
  Log --> Client[Projection · Remote · Web Client]
```

DSH 的结构可以分成四个面：

| 层 | 负责什么 | 典型模块 |
| --- | --- | --- |
| 组合层 | 决定启动时挂载哪些插件 | Profile、Bundle、Patch、Cordis Context |
| Agent 主干 | 推进一次对话并沉淀持久事实 | Session、System Prompt、Tools、Agent、Agent Loop |
| 能力层 | 向 Agent 提供可替换能力 | LLM、FS、Shell、Terminal、Web、Skill、Subagent、Sandbox |
| 产品层 | 把 Agent 暴露给不同运行形态 | Web、Headless、SDK、ACP |

## 先掌握五个概念

**Plugin** 是组合单位。插件向共享 Context 注册 Service、Event Listener 或 Effect；插件卸载时，对应注册随生命周期撤销。

**Profile** 描述一次 DSH 应用启动使用的组合。该版本随发行版提供 `web`、`headless`、`sdk`、`sdk-minimal`、`acp` 等 Profile 模板。

**Agent** 是运行中的公开句柄。默认驱动由 `agent-loop` 提供，扩展插件面向 `ctx.agents` 与 `Agent` 接口，不直接绑定驱动实现。

**Session Event Log** 是持久事实层。模型历史由日志派生；Turn、Step、用户消息、助手消息与 Tool 结果均围绕这条数据主线组织。当前版本的持久化写路径由生命周期持有的 `SessionHandle` 管理，并通过写所有权避免同一 Session 被多个进程同时恢复写入。

**Capability Seam** 把能力拆成 Definition、Provider、Consumer。Provider 可以在组合层替换，Consumer 依赖稳定接口而不是具体实现。

## 应用如何被组装

运行中的 DSH 是一棵启动时按层叠加得到的 Plugin Tree。官方 `web`、`headless`、`sdk`、`acp` 以 `dsh-base` 为共享基础层，`sdk-minimal` 则拥有一套独立的完整配置树。

配置层按顺序应用：Profile 中的 Bundle → Profile Patch → Harness Home Patch → `--patch` Overlay。更高层可以按配置行覆盖或补充已有组合。

## 推荐阅读路径

第一次阅读建议依次看左侧的五个正文分组：

1. **认识 DSH**：先读“全貌”和“阅读路径与角色入口”。
2. **运行时基础**：连续理解组合、启动、Agent、运行机制和 Session。
3. **编排与能力**：先用“编排方式选择”定位，再分别进入 Subagent、Workflow、Jobs 和 Agent Teams；不要把它们视为同一种异步机制。
4. **产品与扩展**：从 Web Client 和插件边界进入，再按接入方式分别阅读 SDK、ACP 或 Webhook。
5. **生产、边界与演进**：完成安全、观测、可靠性、限制和升级判断。

需要统一术语、文档证据、版本规则或源码入口时，使用“附录与规范”分组，而不是从正文猜测未公开契约。
