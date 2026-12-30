---
title: Session 与状态
chapter_id: session-state
slug: session-state
dsh_version: v0.4.0-rc.2
upstream_tag: dsh-v0.4.0-rc.2
upstream_commit: 29eacede0b60be1d4943f53ab40854d55a207ffd
status: draft
verified_at: 2026-12-30
sources:
  - packages/core/session/README.zh.md
  - docs/subsystems/session.zh.md
  - docs/subsystems/persistence.zh.md
  - docs/subsystems/session-projection.zh.md
  - docs/subsystems/session-title.zh.md
  - docs/subsystems/session-reference.zh.md
  - docs/subsystems/session-telemetry.zh.md
  - packages/session/session-format-v2-to-v3/README.zh.md
  - packages/core/session/src/index.ts
  - packages/core/session-store/tests/append.spec.ts
  - docs/upgrade-guide/v0.2.2-rc.1/session-append-overloads/guide.zh.md
  - packages/session/session-persistence/src/handle.ts
  - packages/core/session/src/store.ts
  - packages/core/session-store/src/index.ts
  - docs/subsystems/compaction.zh.md
  - docs/subsystems/session-search.zh.md
  - docs/upgrade-guide/v0.3.0-rc.4/compaction-basic-retain-keys/guide.zh.md
  - docs/upgrade-guide/v0.3.0-rc.4/session-persistence-deletion-members/guide.zh.md
  - docs/upgrade-guide/v0.4.0-alpha.2/subagent-fork-step/guide.zh.md
  - packages/client/ui-chat/src/client/conversation-nodes/turn-tail.ts
  - packages/client/ui-chat/src/client/chat/TurnTailNodeView.tsx
---

# Session 与状态

> **Preview 状态**：本页包含继承稿；本轮只复核 v0.4.0-rc.1 至 v0.4.0-rc.2 影响面；继承正文和图示未逐段重审。升级先读[版本演进](/whitepaper/v0.4.0-rc.2/evolution)。

## v0.4.0-rc.2：Web 分叉入口跟持久关闭对齐

`ctx.sessions.fork()` 仍从源 Session 的稳定前缀创建子 Session。本轮改的是 Web Client 何时允许点分叉：已持久关闭且有关闭回复的轮次，即使关闭回复之后还有 trailing work，也可以从 turn-tail 分叉。崩溃中断（`interrupted`）或没有关闭回复的轮次仍不可分叉。判断依据是持久 `turn/end`，不是气泡后面还有没有工具卡片。[turn-tail](https://github.com/deepseek-ai/deepseek-harness/blob/29eacede0b60be1d4943f53ab40854d55a207ffd/packages/client/ui-chat/src/client/conversation-nodes/turn-tail.ts)。

## v0.4.0-rc.1：压缩检查点、Fork 与删除

压缩默认把截至最后一条助手消息及其工具结果的已应答历史替换成检查点，并在摘要后引用近期对话；尚未被助手跟进的工具结果留在检查点之后。`compactionRetries` 已删除。需要旧的原始消息尾部时设置 `retainTail: true`。[保留键指南](https://github.com/deepseek-ai/deepseek-harness/blob/29eacede0b60be1d4943f53ab40854d55a207ffd/docs/upgrade-guide/v0.3.0-rc.4/compaction-basic-retain-keys/guide.zh.md) · [压缩子系统](https://github.com/deepseek-ai/deepseek-harness/blob/29eacede0b60be1d4943f53ab40854d55a207ffd/docs/subsystems/compaction.zh.md)。

进程内 fork 现在继承父级已记录的全部事件，正在执行的步骤除外。若子级继承了带预设的 `turn/start`，再选预设会以 `agent-preset/locked` 拒绝。[Fork 指南](https://github.com/deepseek-ai/deepseek-harness/blob/29eacede0b60be1d4943f53ab40854d55a207ffd/docs/upgrade-guide/v0.4.0-alpha.2/subagent-fork-step/guide.zh.md)。第三方 `SessionPersistence` 必须实现 `capabilities()` 与 `reserveDeletion()`。[删除成员指南](https://github.com/deepseek-ai/deepseek-harness/blob/29eacede0b60be1d4943f53ab40854d55a207ffd/docs/upgrade-guide/v0.3.0-rc.4/session-persistence-deletion-members/guide.zh.md)。内容搜索改由 `ctx.sessionSearch` 提供。[搜索子系统](https://github.com/deepseek-ai/deepseek-harness/blob/29eacede0b60be1d4943f53ab40854d55a207ffd/docs/subsystems/session-search.zh.md)。

## RC.1：会话类型、活体实例与持久记录

`dsh-session` 提供接口；Session Store 插件才提供运行时服务 `ctx.sessions`。因此只导入类型并不能在最小组合里创建可用会话。Store 的 `enter()` 先安装发布钩子与挂载实例，`announce()` 成功后才启用追加；初始化失败不能当作已可写的 Session。自定义持久化调用方通过 `ctx.sessions.flush(session)` 等待持久化监听器结算，其返回值能区分有没有监听器参与，不能把普通 `append()` 当作耐久性保证。

迁移验收：先用两个不同 ID 建立独立实例，再测重复 ID、通知失败不残留、写入与 flush、关闭后恢复。存储验证用测试副本；浏览器视图能展示消息不证明外部存储已落盘。见 [SessionStore 接口](https://github.com/deepseek-ai/deepseek-harness/blob/29eacede0b60be1d4943f53ab40854d55a207ffd/packages/core/session/src/store.ts)、[运行时实现](https://github.com/deepseek-ai/deepseek-harness/blob/29eacede0b60be1d4943f53ab40854d55a207ffd/packages/core/session-store/src/index.ts)。

Session 解决的不是“把聊天消息存下来”，而是让一次 Agent 工作在**恢复、Fork、重放和调试之后仍能解释当时发生了什么**。它采用事件溯源：Session Event Log 是仅追加事实层，模型历史、标题、Projection 与部分请求状态都从这些事实派生。

## 先看一次真实状态变化

假设用户要求 Agent 读取一个文件，模型调用 Tool，随后系统做上下文压缩，再重启进程恢复会话。DSH 需要同时满足：

1. 能重建用户、Assistant 与 Tool 的模型可见历史；
2. 能知道当时使用了什么模型路由和 Tool Schema；
3. 压缩后模型看到更短历史，但原始事实仍可审计；
4. 重启后得到与持久日志一致的 Surface；
5. 不允许两个进程同时恢复同一个持久 Session 并继续写入。

这就是 Session 设计的核心约束。

```mermaid id=session-model
flowchart LR
  E["Durable Session Events"] --> L["Append-only Event Log"]
  L --> S["Surface Projection"]
  S --> M["deriveMessages()"]
  M --> Q["Next LLM Request"]
  L --> R["Request Header / Context"]
  R --> Q
  X["surfaceOp: replace"] --> S
  X -. "changes visible surface" .-> M
  L --> P["Persistence / Resume / Fork"]
```

## 事实层和视图层必须分开

| 层 | 保存什么 | 谁可以改变它 | 用来做什么 |
| --- | --- | --- | --- |
| Session Event Log | 已发生的持久事实 | 只能 append 新事件 | 恢复、审计、回放、派生 |
| Surface Projection | 当前模型可见节点 | 由事件语义投影 | 生成模型历史 |
| Request Header / Context | 模型请求配置与路由状态 | 由运行时在变化时记录 | 重建当时请求条件 |
| Client Projection | Host / UI 需要的当前视图 | 纯投影与增量通知 | 展示和远端消费 |
| Telemetry | 对外观测记录 | Telemetry Seam / Sink | 诊断和监控，不负责恢复 |

如果把这些层混在一起，就会产生典型错误：把浏览器状态当数据库、把 Telemetry 当恢复依据、把压缩理解成“删除历史”。

## Surface Event 与 Log-only Event

不是所有 Session Event 都会进入模型消息历史。

**Surface Event** 直接参与模型视图，例如 `system/message`、`user/message`、`assistant/message`、`tool/result`。`deriveMessages()` 根据当前 Surface 投影得到下一次请求的消息。

**Log-only Event** 记录运行事实，例如 Turn / Step 边界、失败 attempt、Request Header、Approval 审计或诊断信息。它们可以影响恢复和排障，但不会自动变成一条模型 Message。

这带来一个重要判断：**“写进 Session”不等于“模型会看到”，“模型看到”则必须有可重建的 Session 依据。**

## 一次 Turn 如何落成可恢复事实

以一次包含 Tool 的 Step 为例，持久事实大致沿下面的顺序增长：

1. `turn/start` 标记 Turn 边界；
2. `step/start` 标记一次模型请求开始；
3. System/User Surface 和 Request Header / Context 在 dispatch 前进入日志；
4. 模型产生 Assistant 输出或 Tool Call；
5. Tool 结算后写入 Tool Result；
6. `step/end` 关闭本 Step；
7. 如需继续推理，下一 Step 再从日志派生模型历史；
8. `turn/end` 记录本轮最终结束原因。

恢复时不需要保存一份“运行时 messages 快照”作为第二真源。系统读取持久 Session，重新投影 Surface，并折叠最新请求状态即可得到下一步需要的上下文。

## Replace 为什么不是删除历史

压缩、系统提示词更新等场景需要改变“以后模型看到什么”，但直接删除旧事件会破坏审计和回放。因此 Surface 支持 replacement 语义：新事件通过 `surfaceOp: replace` 改变当前可见节点，旧事件仍留在日志。

可以把它理解为：

- **事实层**回答“过去发生过什么”；
- **Surface**回答“下一次模型现在应该看到什么”。

这两者必须允许不同，否则无法同时做到上下文演进与历史可追踪。

## Request 状态为什么也要记录

只保存消息还不足以复现一次模型请求。Provider、Model、采样/推理配置和 Tool Schemas 属于 Request Header；路由容量、Context Window 与 System Prompt Update 能力属于 Request Context。

运行时只在这些状态发生变化或需要开启新 series 时追加对应记录，恢复时折叠最新状态。这样可以回答“同一段消息当时是用哪个模型、哪些工具、什么路由能力发出去的”，而不是只能看到文本。

## Projection 不拥有事实

Session Projection Seam 用纯函数把 Event Log 投影成 Host、Client 或其他 Consumer 需要的快照。Projection 可以缓存当前状态并发送变化通知，但它不是第二数据库。

这点对 Web Client 尤其重要：浏览器中的 Conversation Model 是消费结果。页面刷新、远端重连或另一种 Client 都应该重新从权威 Session / Projection 链路得到状态，而不是依赖某个浏览器实例保存的隐藏事实。

## SessionHandle：谁可以继续写

持久 Session 的写入还需要解决并发所有权。当前版本由生命周期持有的 `SessionHandle` 管理持久写路径：create / resume 在发布 Agent 之前取得写所有权，同一个持久 Session 同时至多由一个进程继续写入。

| 生命周期阶段 | SessionHandle 的作用 |
| --- | --- |
| Create | 建立持久身份并取得写所有权 |
| Resume | 读取已有日志并以 write 模式重新取得所有权 |
| Running | 持有本 Agent 生命周期内的持久写路径 |
| Flush | 等待已注册持久化监听器完成当前屏障 |
| Close | 完成收尾后释放写所有权 |

因此 `ctx.agents.create()` / `resume()` 是异步生命周期操作。若另一个进程仍持有对应 Session 的写权，不能把第二次恢复当作普通“打开文件”继续写。

## Fork：复制稳定前缀，不共享写入尾部

`ctx.sessions.fork()` 从源 Session 的**稳定前缀**创建子 Session，并记录谱系。默认应在没有开放 Turn 的边界 Fork；若源会话仍在运行，需要裁剪到已经完成的稳定位置。

Fork 后父子拥有各自日志尾部。它适合“从某个已确定历史点探索另一条路线”，不等于两个 Agent 共享同一个可变 Session。

## Flush：`whenIdle()` 不等于已经可靠落盘

普通 append 和 Turn 结束不应被自动理解为同步持久化完成。调用方如果接下来要从外部存储读取、备份或交给另一个进程，应使用显式持久化屏障 `ctx.sessions.flush(session)`。

`flush()` 完成表示已注册的持久化监听器完成本次刷新。这个区别能避免一种很隐蔽的错误：运行时已经 idle，于是调用方立刻读取磁盘，却把仍在缓冲区里的最后一段事件误判为丢失。

## 标题、引用、Telemetry 为什么不是 Session 本体

`session-title` 根据已有消息生成标题快照，并记录标题对应的来源位置；它是可派生/可审计的附加状态，不是模型历史本身。

`session-reference` 用结构化引用表达另一个 Session 的上下文关系，避免把整段历史作为匿名文本复制进当前会话。

Session Telemetry 则把经过分类和脱敏的观测记录发送到外部 Sink。它适合监控，不具备 Session Event Log 的恢复职责。Telemetry 丢失不应改变会话事实，Session Log 也不应为了观测方便无限承载外部监控数据。

## 失败与恢复边界

| 问题 | 真实风险 | 恢复/处理方式 |
| --- | --- | --- |
| 非规范或旧格式 Request Header | 无法可靠重建当前请求状态 | 迁移或拒绝读取，不能静默猜测 |
| 两个进程同时恢复同一 Session | 产生并发写入与顺序歧义 | 由 SessionHandle 写所有权阻止 |
| 在开放 Turn 中随意 Fork | 子 Session 可能继承半完成状态 | 只使用稳定前缀 |
| 只看 Projection 不看 Event Log | 丢失历史事实和失败细节 | 审计/恢复回到 Session Log |
| 把 `whenIdle()` 当持久化完成 | 外部读取可能看到旧状态 | 使用 `flush()` 屏障 |
| 把 Telemetry 当恢复数据 | 观测采样/脱敏后信息并不完整 | 恢复只依赖持久 Session |
| 直接删除旧消息做压缩 | 无法回放原始事实 | 使用 Surface replacement |

## V3 对自定义工具意味着什么

`v0.1.5-rc.2` 使用 Session V3。官方迁移器从受支持的旧日志生成 V3，并保留原文件；迁移后的 Session 不支持直接降级读取。

如果你维护自定义 Session 读取器、导出器、审计工具或数据分析程序，不应只检查“JSON 还能解析”。还需要适配：

- V3 事件词汇与 canonical request envelope；
- Surface replacement 语义；
- Request Header / Context 的折叠方式；
- seed / fork / resume 生命周期边界。

## 排障时先问三个问题

1. **我要找的是事实还是当前视图？**事实看 Event Log，当前模型视图看 Surface / Projection。
2. **问题发生在内存运行还是持久恢复？**运行异常看 Agent Loop；恢复/并发写入看 Persistence 与 SessionHandle。
3. **我要证明“模型看到过”还是“系统记录过”？**前者必须能映射到 Surface，后者可能只是 Log-only Event。

源码阅读建议先从 `docs/subsystems/session.zh.md` 建立事件模型，再进入 `docs/subsystems/session-projection.zh.md` 与 `docs/subsystems/persistence.zh.md`；需要处理升级时最后看 V2 → V3 迁移器。

## Session.append：单条和批次是两种调用形状

在本预览目标版本，`Session.append` 接受带类型的单条事件，也接受事件元组数组。单条调用返回一个事件，批量调用返回数组。通常无需修改普通单事件调用；风险集中在把只支持单条的函数赋值给 `Session['append']` 的插件包装器、监控代理与测试替身。验收时分别检查单条和数组两条路径，不要只验证单条能通过。

批量追加的调用形状不等于磁盘持久化承诺：存储后端的 crash durability 仍按 `SessionHandle.flush()` 契约判断。

参考（上一版细节，未随本版重审）：[Session 实现](https://github.com/deepseek-ai/deepseek-harness/blob/29eacede0b60be1d4943f53ab40854d55a207ffd/packages/core/session/src/index.ts#L853) · [两种调用形状的测试](https://github.com/deepseek-ai/deepseek-harness/blob/29eacede0b60be1d4943f53ab40854d55a207ffd/packages/core/session-store/tests/append.spec.ts) · [重载迁移与测试入口](https://github.com/deepseek-ai/deepseek-harness/blob/29eacede0b60be1d4943f53ab40854d55a207ffd/docs/upgrade-guide/v0.2.2-rc.1/session-append-overloads/guide.zh.md) · [持久层句柄](https://github.com/deepseek-ai/deepseek-harness/blob/29eacede0b60be1d4943f53ab40854d55a207ffd/packages/session/session-persistence/src/handle.ts)。
