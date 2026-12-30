---
title: Agent Core
chapter_id: agent-core
slug: agent-core
dsh_version: v0.4.0-rc.2
upstream_tag: dsh-v0.4.0-rc.2
upstream_commit: 29eacede0b60be1d4943f53ab40854d55a207ffd
status: draft
verified_at: 2026-12-30
sources:
  - docs/architecture.zh.md
  - docs/subsystems/core.zh.md
  - packages/core/README.zh.md
  - packages/core/agent/src/index.ts
  - packages/core/agent-loop/src/index.ts
  - packages/core/session/src/store.ts
  - packages/core/session-store/src/index.ts
  - docs/upgrade-guide/v0.4.0-alpha.2/agent-loop-create/guide.zh.md
  - docs/upgrade-guide/v0.3.0-rc.4/agent-factory-start/guide.zh.md
  - docs/upgrade-guide/v0.4.0-alpha.1/agent-carrier/guide.zh.md
  - docs/upgrade-guide/v0.3.0-rc.4/tool-registry-selector/guide.zh.md
---

# Agent Core

> **Preview 状态**：本页包含继承稿；本轮只复核 v0.4.0-rc.1 至 v0.4.0-rc.2 影响面；继承正文和图示未逐段重审。升级先读[版本演进](/whitepaper/v0.4.0-rc.2/evolution)。

## v0.4.0-rc.1：创建入口和工厂接口再次收口

新建空白 Session 使用 `ctx.agents.create()`，导入或 fork 的可写数据使用 `ctx.agents.createFromData()`，恢复已存储 Session 使用 `ctx.agents.resume()`。三者都返回由调用方持有的 `AgentHandle`。`ctx.agentLoop.create()` 已移除；旧代码若仍从循环上创建并直接拿 `Agent`，改为走注册表并在结束时 `dispose()`。[创建指南](https://github.com/deepseek-ai/deepseek-harness/blob/29eacede0b60be1d4943f53ab40854d55a207ffd/docs/upgrade-guide/v0.4.0-alpha.2/agent-loop-create/guide.zh.md)。

自定义工厂不再实现 `createAgent` / `createFromData` / `resume`，改为实现 `AgentFactory.start(ownerCtx, request)`，并按 `request.kind` 分支。向 `create` 传入 seed 或 restore 选项会在调用工厂前失败。[工厂指南](https://github.com/deepseek-ai/deepseek-harness/blob/29eacede0b60be1d4943f53ab40854d55a207ffd/docs/upgrade-guide/v0.3.0-rc.4/agent-factory-start/guide.zh.md)。`agentCarrier` 不再导出，作用域事件目标改用 `scopeTarget(agent, agent)`。[carrier 指南](https://github.com/deepseek-ai/deepseek-harness/blob/29eacede0b60be1d4943f53ab40854d55a207ffd/docs/upgrade-guide/v0.4.0-alpha.1/agent-carrier/guide.zh.md)。

创建成功后，`dispose()` 用来停止并等待循环退出、撤销 Agent 与 Session membership，再释放作用域。按 ID 查询只得到 `Agent`，不等于持有可以释放该实例的句柄。

创建和恢复要等初始化与发布阶段完成。若后续声明监听器失败，启动应拒绝并清理；先前已经送出的通知仍可能被观察到，消费者不能把 `created` 看成永不回滚的提交信号。验收时对同一会话分别跑成功、初始化失败、创建方释放三条路径。

源码：[AgentHandle 与 AgentFactory](https://github.com/deepseek-ai/deepseek-harness/blob/29eacede0b60be1d4943f53ab40854d55a207ffd/packages/core/agent/src/index.ts) · [默认 factory 与创建流程](https://github.com/deepseek-ai/deepseek-harness/blob/29eacede0b60be1d4943f53ab40854d55a207ffd/packages/core/agent-loop/src/index.ts)。

Core 是 DSH 的产品 API 主干，但它仍然由可替换插件组成。Session、System Prompt、Tools、Agent 与 Agent Loop 各自拥有清晰职责；默认循环只是 `Agent` 约定的一种实现。

## Core 包的职责

| 包 | 公开能力 | 责任 |
| --- | --- | --- |
| `scope` | Agent 作用域原语 | 隔离单个 Agent 的注册与事件路由 |
| `session` / `session-store` | 会话接口 / `ctx.sessions` | 前者定义契约；后者实现 Store 与 Live Session |
| `system-prompt` | `ctx.systemPrompt` | 系统提示词分段组装 |
| `tools` | `ctx.tools` | Tool 注册与受守卫执行流水线 |
| `tool-registry-native` / `tool-registry-ptc` | Native 或 PTC 根注册表 | 决定模型直接看到工具，还是只看到 `run_code` |
| `agent` | `ctx.agents` | 公开 `Agent` 句柄、注册表与事件 |
| `agent-default-model` | `ctx.agentDefaultModel` | 新 Agent 的部署级默认模型 |
| `agent-loop` | 向 `ctx.agents` 注册 factory | 默认 Turn / Step 驱动器 |

## Agent API 与 Agent Loop 分离

插件应依赖 `dsh-agent` 提供的公开 `Agent` 契约，而不是导入默认 `agent-loop` 实现。这样循环驱动器可以被替换，UI、Hook、Tool 与业务插件仍然面向相同 Agent 句柄工作。

当前版本中旧的 `ctx.agent` 隐式访问已移除。需要操作具体 Agent 的调用方必须显式持有或接收 `Agent`，避免代码在多 Agent 场景中误用“当前 Agent”这一隐式全局概念。

## 一次 Step 依赖哪些 Core 能力

Agent Loop 在 Step 开始前从多个注册表组装请求面：System Prompt 生成模型可见提示词，Tools 生成当前 Agent 可见 schema，Session 提供派生历史，LLM Adapter 最终准备模型调用。

模型返回后，Assistant settlement 与 Tool Result 继续写入 Session。下一 Step 再从同一日志派生新的模型历史，因此 Core 的数据闭环以 Session Event 为中心，而不是以 Agent Loop 内部内存为中心。

## Scope 解决什么问题

一个进程可以同时运行多个能力集合不同的 Agent。Agent Scope 为每个 Agent 建立隔离的 Cordis 贡献链，Preset、Tool presentation、Prompt 段、Skill 等能力可以只挂载到目标 Agent，而不污染同进程其他会话。

因此“全局 Context”与“Agent Context”需要明确区分：部署 Provider 通常挂在全局 Context；会话个性化能力通常挂在 Agent Scope。

## Core 的稳定边界

新增模型可见能力通常不需要修改 Agent Loop：Tool 注册到 `ctx.tools`，系统上下文进入 Prompt / Session，拦截走 `agent/*` 或 `tools/*` 事件。只有标准 Turn / Step 生命周期本身不满足产品需求时，才需要考虑自定义 Agent 驱动器。
