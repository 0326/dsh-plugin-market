---
title: 编排方式选择
chapter_id: subagent-workflow-jobs
slug: subagent-workflow-jobs
dsh_version: v0.4.0-rc.2
upstream_tag: dsh-v0.4.0-rc.2
upstream_commit: 29eacede0b60be1d4943f53ab40854d55a207ffd
status: draft
verified_at: 2026-12-30
sources:
  - packages/subagent/README.zh.md
  - docs/subsystems/subagent.zh.md
  - packages/jobs/README.zh.md
  - docs/subsystems/jobs.zh.md
  - docs/subsystems/agent-team.zh.md
  - docs/upgrade-guide/v0.3.0-rc.3/workflow-ralph-removal/guide.zh.md
---

# 编排方式选择

> **Preview 状态**：本页包含继承稿；本轮只复核 v0.4.0-rc.1 至 v0.4.0-rc.2 影响面；继承正文和图示未逐段重审。升级先读[版本演进](/whitepaper/v0.4.0-rc.2/evolution)。

DSH 没有一个统一的“异步任务”抽象。Subagent、Jobs 和 Agent Teams 分别解决**独立推理、后台生命周期、长期多角色协作**。本版已移除 `workflow` 与 `ralph` 工具；需要确定性 fan-out / join 时，由调用方自己编排 Subagent，而不是再找一个内置脚本引擎。选择时先判断你需要保存什么状态、由谁拥有它、失败后从哪里继续。

## 先用三个问题做选择

1. **任务是否需要自己的 Agent 历史？**需要独立上下文、工具过程或后续继续时，优先 Subagent。
2. **是否只是一个耗时操作不应阻塞当前 Turn？**不需要另一套推理历史时，优先 Jobs。
3. **是否需要多个持续角色长期交换消息并共享任务状态？**只有这种场景才考虑实验性的 Agent Teams。

如果答案都是否，普通 Tool Call 往往已经足够。旧 Workflow 脚本不能再当作本版能力；迁移见[Workflow 章](/whitepaper/v0.4.0-rc.2/workflow-orchestration)。

## 用同一组维度比较

| 维度 | Subagent | Jobs | Agent Teams |
| --- | --- | --- | --- |
| 核心对象 | 独立 Agent / Session | Session 所属后台任务 | Lead + Teammates + Mailbox + Task DAG |
| 是否拥有独立推理历史 | 是 | 否 | 是，多个持续 Agent |
| 谁控制流程 | 父 Agent / 委派接口 | 启动 Job 的 Agent Session | 多个角色围绕共享任务状态协作 |
| 适合解决 | 一项需要独立上下文的认知任务 | 长耗时 Tool 后台化 | 长期多角色协作 |
| 主要失败边界 | 子 Agent / Provider / Session 生命周期 | 任务失败、取消、拥有者生命周期 | 实验能力变化、角色/任务状态协调 |
| 不应把它当成 | 后台函数队列 | 跨进程可靠队列 | 稳定的默认编排基础 |

这张表的重点是**状态所有权不同**。选错机制后，最常见的问题不是“跑不起来”，而是恢复、取消和诊断时找不到真正的状态拥有者。

## 三个具体场景

### 场景一：让另一个 Agent 做代码审查

代码审查需要自己的上下文、工具调用和可继续历史。父 Agent 只关心委派、状态和最终结果，因此使用 Subagent。子代理现在返回助手最终回复，不再走 `structured_output`。

### 场景二：并行调研三个方案，再统一收敛

这里要规定“并行启动 → 等待结果 → 按条件补充 → 汇总”。本版不再提供 Workflow 工具。调用方用 `delivery: 'caller'` 启动多项 Subagent，等待每项结果后再汇总。协调规则属于调用方，不属于某个已移除的脚本引擎。见[Workflow 移除指南](https://github.com/deepseek-ai/deepseek-harness/blob/29eacede0b60be1d4943f53ab40854d55a207ffd/docs/upgrade-guide/v0.3.0-rc.3/workflow-ralph-removal/guide.zh.md)。

### 场景三：导出任务预计执行十分钟

如果导出只是一个长时间 Tool，不需要独立推理历史，当前 Agent 应尽快继续工作，则注册为 Job。Job 属于启动它的 Agent Session，完成后通过 Session 内通知回到拥有者。前台 shell 在转入后台之前不会出现在任务列表中。

若业务要求跨进程持久投递、自动重试、去重、SLA 或重启后继续执行，这些保证不应从 Jobs 推导出来，应由外部可靠任务系统承担。

### 场景四：多个角色长期维护同一任务板

如果 Lead、研究员、实现者需要持续存在、互相发消息并共同维护 Task DAG，Agent Teams 的模型更贴近问题。新根 Session 会沿用团队协作开关的默认值。它仍是实验能力；生产系统必须准备禁用或替换后的降级路径。

## 组合不是替代关系

Subagent 内可以启动 Job；Agent Teams 维护多个持续角色及共享协作状态。组合后仍分别保留各自的状态归属：Subagent 拥有独立推理历史，Job 归启动它的 Session 所有。不要把生命周期混成一个“任务状态”。

## 常见误用

| 误用 | 为什么有问题 | 更合适的处理 |
| --- | --- | --- |
| 用 Subagent 只是为了不阻塞一个 Shell 命令 | 为简单后台执行引入额外 Agent 历史与生命周期 | Jobs |
| 用 Jobs 承担需要持续推理的研究任务 | Job 没有独立 Agent 历史 | Subagent |
| 继续调用已移除的 `workflow` / `ralph` | 本版工具列表不再提供这些入口 | 调用方编排 Subagent |
| 把 Jobs 当可靠消息队列 | 当前契约重点是 Session 内后台生命周期 | 外部可靠任务系统 |
| 默认依赖 Agent Teams | 当前版本仍属实验能力且非默认 Profile | 保留 Subagent 等稳定降级路径 |

## 最终判断

需要**另一条 Agent 历史**，选 Subagent；需要**把一个耗时操作放到后台**，选 Jobs；需要**多个持续角色共享协作状态**，才考虑 Agent Teams。需要明确协调程序时，由调用方编排 Subagent。

继续阅读时再进入左侧机制文章。官方入口集中在 `packages/subagent/`、`packages/jobs/` 与 `docs/subsystems/agent-team.zh.md`。
