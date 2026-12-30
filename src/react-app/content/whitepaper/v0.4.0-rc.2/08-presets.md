---
title: Preset 与 Agent 组装
chapter_id: presets
slug: presets
dsh_version: v0.4.0-rc.2
upstream_tag: dsh-v0.4.0-rc.2
upstream_commit: 29eacede0b60be1d4943f53ab40854d55a207ffd
status: draft
verified_at: 2026-12-30
sources:
  - packages/preset/README.zh.md
  - docs/subsystems/scope.zh.md
  - docs/subsystems/system-prompt.zh.md
  - docs/upgrade-guide/v0.3.0-rc.2/chat-tools/guide.zh.md
  - packages/bundle/web-app/presets/chat.patch.yml
  - packages/bundle/sdk-preset/presets/chat.patch.yml
---

# Preset 与 Agent 组装

> **Preview 状态**：本页包含继承稿；本轮只复核 v0.4.0-rc.1 至 v0.4.0-rc.2 影响面；继承正文和图示未逐段重审。升级先读[版本演进](/whitepaper/v0.4.0-rc.2/evolution)。


Agent Preset 解决“同一个 DSH 进程里，不同 Session 使用不同 Agent 能力集合”的问题。它不是启动 Profile：Profile 决定整个进程装什么，Preset 决定某个 Agent 作用域里启用什么。

## Scope 关系

```mermaid id=preset-scope
flowchart TB
  G["全局 Profile / Providers"] --> A1["Agent A Scope"]
  G --> A2["Agent B Scope"]
  P1["Preset：analyst / agent.cordis.yml"] --> A1
  P2["Preset：coder / agent.cordis.yml"] --> A2
  A1 --> T1["Tools / Skills / Prompt / Persona A"]
  A2 --> T2["Tools / Skills / Prompt / Persona B"]
```

## Preset 的基本结构

一个 Agent Preset 是一个目录，核心文件为 `agent.cordis.yml`。从该 Preset 创建的 Session 会在自己的 Agent Scope 中挂载对应 Tool、Prompt 段、Skill 与其他插件贡献；同进程其他 Session 保持各自组合。

`agent-presets` 提供 `ctx.agentPresets`，负责 Preset 发现、名单、挂载与创作；`persona` 提供可组合的人设行，使 Preset 可以改变 Agent 身份，而不仅是 Tool 列表。

## Profile 与 Preset 的边界

| 维度 | Profile | Agent Preset |
| --- | --- | --- |
| 生命周期 | 进程启动级 | Agent / Session 级 |
| 作用范围 | 整棵 Plugin Tree | 单个 Agent Scope |
| 典型内容 | Provider、Host、Web、基础能力 | Tool、Skill、Prompt、Persona |
| 是否可多种并存 | 一个进程启动一个 Profile | 一个进程可同时有多个不同 Preset Agent |

需要新增一个全局 FS Provider 时用 Profile；需要某类 Agent 多一个领域 Skill 时用 Preset。

## Scope 如何保证隔离

Preset 挂载发生在 Agent Context 中。Scope 把该 Agent 的注册加入自己的父链，并让对应 Effect 随 Agent 生命周期销毁。因此 Preset 不需要修改全局注册表，也不会因为一个会话启用了某个 Tool 就让全部会话同时获得该 Tool。

## RC.3：内置聊天预设不继承全部工具

Web、Desktop 和 `sdk-preset` 的内置 `chat` 用 Native 根注册表将模型可见工具限制为可用的 `web_search` / `web_fetch`；被排除的工具返回 `UNKNOWN_TOOL`。常规工作目录提示也不再注入；历史消息保留，目录变更或会话恢复仍可能发出通知。自定义补丁替换 `preset-chat.config.plugins` 时不能假定自动继承这条限制。需要插件工具时新建标准会话，而不是扩大内置聊天预设。见[官方迁移说明](https://github.com/deepseek-ai/deepseek-harness/blob/29eacede0b60be1d4943f53ab40854d55a207ffd/docs/upgrade-guide/v0.3.0-rc.2/chat-tools/guide.zh.md)、[Web 预设](https://github.com/deepseek-ai/deepseek-harness/blob/29eacede0b60be1d4943f53ab40854d55a207ffd/packages/bundle/web-app/presets/chat.patch.yml)和[SDK 预设](https://github.com/deepseek-ai/deepseek-harness/blob/29eacede0b60be1d4943f53ab40854d55a207ffd/packages/bundle/sdk-preset/presets/chat.patch.yml)。

## Tool Presentation

Agent 可用能力与模型最终看到的 Tool Schema 不是同一层。本版不再提供 `@deepseek-ai/dsh-agent-tool-presentation` 选择器；Preset 和自定义 Profile 必须直接声明 Native 或 PTC 根注册表。未指定根注册表的 Preset 继承最近的根。见[注册表指南](https://github.com/deepseek-ai/deepseek-harness/blob/29eacede0b60be1d4943f53ab40854d55a207ffd/docs/upgrade-guide/v0.3.0-rc.4/tool-registry-selector/guide.zh.md)。

## 适合业务插件的方式

业务产品通常应把“部署级能力”与“角色级能力”拆开：Provider 和基础 Service 放 Profile / Bundle，领域 Tool、Skill、Prompt 和 Persona 放 Preset。这样同一部署可以运行多个业务 Agent，同时共享底层基础设施。

源码定位建议从 `packages/preset/`、`docs/subsystems/scope.zh.md` 与 `docs/subsystems/system-prompt.zh.md` 进入。
