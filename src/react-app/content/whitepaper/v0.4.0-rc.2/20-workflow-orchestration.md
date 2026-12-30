---
title: Workflow 编排
chapter_id: workflow-orchestration
slug: workflow-orchestration
dsh_version: v0.4.0-rc.2
upstream_tag: dsh-v0.4.0-rc.2
upstream_commit: 29eacede0b60be1d4943f53ab40854d55a207ffd
status: draft
verified_at: 2026-12-30
sources:
  - docs/upgrade-guide/v0.3.0-rc.3/workflow-ralph-removal/guide.zh.md
  - packages/subagent/README.zh.md
  - docs/subsystems/subagent.zh.md
  - packages/sandbox/README.zh.md
---

# Workflow 编排

> **Preview 状态**：本页包含继承稿；本轮只复核 v0.4.0-rc.1 至 v0.4.0-rc.2 影响面；继承正文和图示未逐段重审。升级先读[版本演进](/whitepaper/v0.4.0-rc.2/evolution)。

本版不再提供用于 JavaScript 编排的 `workflow` 工具，也不再提供每个 Round 启动全新 Agent 的 `ralph` 工具。打开 Profile 时，DSH 会移除已退役的 Ralph 组合包。已有 Session 仍可打开并显示原始工具调用和结果，专用工作流运行卡片已移除。见[官方移除指南](https://github.com/deepseek-ai/deepseek-harness/blob/29eacede0b60be1d4943f53ab40854d55a207ffd/docs/upgrade-guide/v0.3.0-rc.3/workflow-ralph-removal/guide.zh.md)。

Workflow 曾经解决的问题仍然存在：**如何把多个 Agent 动作组织成明确、可取消、可收敛的协调过程**。变化在于，这套协调不再由内置脚本引擎持有，而要由调用方自己拥有。

## 旧行为与新行为

| 对象 | 旧行为 | 新行为 |
| --- | --- | --- |
| 模型入口 | 可调用 `workflow` / `ralph` | 工具列表中不再出现这两项 |
| 协调逻辑 | Workflow 脚本 + `WorkflowRun` | 调用方启动多项 Subagent 并等待结果 |
| 进度投影 | `tool-workflow` 写入父 Session | 已有历史仍可显示；新会话不再产生这类卡片 |
| 失败语义 | 脚本区分 fatal 与子任务失败 | 由调用方检查每个 `SubagentResult.stopReason` |

所以本页不再把 Workflow 描述成当前可启用的编排层。它保留为迁移说明：旧 Profile、技能和提示词若仍要求调用 `workflow` 或 `ralph`，必须改写。

## 迁移判断

1. 从自定义 `cordis.patch.yml`、组合包补丁和预设插件列表中删除 `@deepseek-ai/dsh-workflow-ptc`、`@deepseek-ai/dsh-tool-workflow`、`@deepseek-ai/dsh-client-ui-workflow-run` 和 `@deepseek-ai/dsh-tool-ralph`。
2. 从系统提示词 `config.toolOrder` 中移除 `workflow` 和 `ralph`。
3. 单项任务改用 [Subagent](/whitepaper/v0.4.0-rc.2/subagent-delegation)。需要并行、等待和汇总时，由调用方通过 `delivery: 'caller'` 启动激活并等待每项结果。
4. 只是长时间执行、不需要独立推理历史时，使用 [Jobs](/whitepaper/v0.4.0-rc.2/jobs-background)。

## 如何验证

用受影响的 Profile 和预设启动新 Session，确认工具列表没有 `workflow` 和 `ralph`，委派任务走的是预期 Subagent 提供方。旧 Session 能打开只证明历史可读，不证明新会话仍能启动 Workflow。

## 没有变化的边界

Subagent 仍拥有独立推理历史；Jobs 仍管理 Session 内后台生命周期；Sandbox 仍负责执行效果边界。移除 Workflow 不等于取消这些机制，也不把 Worker Thread 或脚本隔离重新定义成安全沙箱。不可信代码仍需要 Sandbox、Remote Runtime 或其他真正的安全边界。

源码定位优先从 `docs/upgrade-guide/v0.3.0-rc.3/workflow-ralph-removal/guide.zh.md`、`docs/subsystems/subagent.zh.md` 和 `packages/subagent/` 进入。
