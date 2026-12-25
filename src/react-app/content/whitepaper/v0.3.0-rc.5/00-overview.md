---
title: DSH 全貌
chapter_id: overview
slug: overview
dsh_version: v0.3.0-rc.5
upstream_tag: dsh-v0.3.0-rc.5
upstream_commit: 42235f1263a2e7bd2e07617d27f498dcbb77a261
status: draft
verified_at: 2026-12-25
sources:
  - README.zh.md
  - docs/architecture.zh.md
  - packages/README.zh.md
  - package.json
  - packages/core/agent/src/index.ts
  - packages/core/tools/src/index.ts
  - packages/account/deepseek-auth/src/index.ts
  - packages/shell/tool-bash/src/index.ts
  - packages/shell/tool-pwsh/src/index.ts
  - packages/client/ui-tool/src/client/tool/models/terminal-card-model.ts
---

# DSH 全貌

> **Preview 状态**：本页包含继承稿；本轮只复核 RC.5 影响面；继承正文和图示未逐段重审。升级先读[版本演进](/whitepaper/v0.3.0-rc.5/evolution)。

## RC.5：PowerShell 参数兼容性，与超时转后台的状态显示

标准的一次性 PowerShell 工具和 Bash 一样：模型可见 schema 仍要求 `description` 与 `command`，执行层接受省略 `description` 以及任意字段顺序；若传入说明，必须是非空白字符串。前台 Bash / PowerShell 命令超时后转入后台任务时，结果不再代表一次已结束的命令，终端卡片改用通用展示，不推断退出状态。见[迁移检查](/whitepaper/v0.3.0-rc.5/evolution)。

## RC.4：Bash 的声明和执行兼容性要分开看

标准的一次性 Bash 工具仍在模型可见 schema 中要求 `description`，但执行层现在接受省略它的调用。集成方应继续传有意义的说明，不必再把缺少说明一律判为执行失败。终端卡片按结果中的绝对 `cwd` 辨认这类一次性命令，不从持久 shell 的输出猜退出码。见[迁移检查](/whitepaper/v0.3.0-rc.5/evolution)。

## RC.3：升级先确认两套默认值

- macOS / Windows 自动电脑操作默认开启，但开启不是授权。需要继续关闭的 Profile 要显式设置；已有开关值保留。见[启动装配](/whitepaper/v0.3.0-rc.5/boot-config)。
- 默认聊天预设只暴露可用的网页搜索和抓取工具；需要其他能力时改用标准会话。见[预设](/whitepaper/v0.3.0-rc.5/presets)。
- 实时投屏可显示虚拟指针。检查权限、工具可见性与预览表现时，应分别验收；见[客户端边界](/whitepaper/v0.3.0-rc.5/web-client)和[升级清单](/whitepaper/v0.3.0-rc.5/evolution)。

## 从 RC.5 升级，先确认哪条边界受影响

- **维护宿主、SDK 或自定义 Profile**：先看 [Agent 创建与释放](/whitepaper/v0.3.0-rc.5/agent-core)，再测 [Session 恢复与落盘](/whitepaper/v0.3.0-rc.5/session-state)。
- **开发插件**：先确认部署选了 Native 还是 PTC 根，再按 [工具注册迁移](/whitepaper/v0.3.0-rc.5/plugin-development) 检查模型可见入口与子工具绑定。
- **接入企业数据**：用 [Web 选路与鉴权](/whitepaper/v0.3.0-rc.5/core-capabilities) 分开检查模型、搜索和抓取，不以模型路由推定网络边界。

目标上游锁定为 `42235f12`。Node 版本范围是 `^24.22.3 || >=26.13.1`（[上游 package.json](https://github.com/deepseek-ai/deepseek-harness/blob/42235f1263a2e7bd2e07617d27f498dcbb77a261/package.json)）。升级执行顺序及验收条件见 [版本演进](/whitepaper/v0.3.0-rc.5/evolution)。

DeepSeek Harness（DSH）是一个开源 Agent Harness。它建立在 Cordis 之上，产品能力通过插件组合形成；模型适配器、Tool Registry、Session Log、Agent Loop 等都处在可替换的插件树中。

> 当前预览：`dsh-v0.3.0-rc.5`（`42235f12`）；最后已发布版仍为 `v0.1.5-rc.2`。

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
