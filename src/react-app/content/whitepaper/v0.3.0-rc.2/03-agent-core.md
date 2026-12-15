---
title: Agent Core
chapter_id: agent-core
slug: agent-core
dsh_version: v0.3.0-rc.2
upstream_tag: dsh-v0.3.0-rc.2
upstream_commit: 3c8592f5417a5cb74e52832ac656260f3a3b58ee
status: draft
verified_at: 2026-12-15
sources:
  - docs/architecture.zh.md
  - docs/subsystems/core.zh.md
  - packages/core/README.zh.md
  - packages/core/agent/src/index.ts
  - packages/core/agent-loop/src/index.ts
  - packages/core/session/src/store.ts
  - packages/core/session-store/src/index.ts
---

# Agent Core

> **Preview 状态**：本页包含继承稿；本轮只复核 RC.2 影响面；继承正文和图示未逐段重审。升级先读[版本演进](/whitepaper/v0.3.0-rc.2/evolution)。

## RC.1：由调用方持有 Agent 生命周期

新建和恢复使用 `ctx.agents.create()` / `ctx.agents.resume()`。默认循环仍注册 factory。旧代码若直接调用 `ctx.agentLoop.createAgent()`、`resume()` 或 `createFromData()`，改调 `ctx.agents.create()`、`resume()` 或 `createFromData()`；已有 registry 调用不用为此改入口。创建成功返回 `AgentHandle`，其中的 `dispose()` 用来停止并等待循环退出、撤销 Agent 与 Session membership，再释放作用域。按 ID 查询只得到 `Agent`，不等于持有可以释放该实例的句柄。

创建和恢复要等初始化与发布阶段完成。若后续声明监听器失败，启动应拒绝并清理；先前已经送出的通知仍可能被观察到，消费者不能把 `created` 看成永不回滚的提交信号。验收时对同一会话分别跑成功、初始化失败、创建方释放三条路径。

源码：[AgentHandle 与 AgentFactory](https://github.com/deepseek-ai/deepseek-harness/blob/3c8592f5417a5cb74e52832ac656260f3a3b58ee/packages/core/agent/src/index.ts) · [默认 factory 与创建流程](https://github.com/deepseek-ai/deepseek-harness/blob/3c8592f5417a5cb74e52832ac656260f3a3b58ee/packages/core/agent-loop/src/index.ts)。

Core 是 DSH 的产品 API 主干，但它仍然由可替换插件组成。Session、System Prompt、Tools、Agent 与 Agent Loop 各自拥有清晰职责；默认循环只是 `Agent` 约定的一种实现。

## Core 包的职责

| 包 | 公开能力 | 责任 |
| --- | --- | --- |
| `scope` | Agent 作用域原语 | 隔离单个 Agent 的注册与事件路由 |
| `session` / `session-store` | 会话接口 / `ctx.sessions` | 前者定义契约；后者实现 Store 与 Live Session |
| `system-prompt` | `ctx.systemPrompt` | 系统提示词分段组装 |
| `tools` | `ctx.tools` | Tool 注册与受守卫执行流水线 |
| `agent-tool-presentation` | Agent 内工具呈现 | 按 Preset 控制模型看到哪些 Tool |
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
