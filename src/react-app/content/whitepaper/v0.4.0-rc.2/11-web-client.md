---
title: Web Client 架构
chapter_id: web-client
slug: web-client
dsh_version: v0.4.0-rc.2
upstream_tag: dsh-v0.4.0-rc.2
upstream_commit: 29eacede0b60be1d4943f53ab40854d55a207ffd
status: draft
verified_at: 2026-12-30
sources:
  - docs/subsystems/web-client.zh.md
  - docs/subsystems/client-modules.zh.md
  - docs/subsystems/slots.zh.md
  - docs/subsystems/client-resources.zh.md
  - docs/subsystems/sidebar-right.zh.md
  - docs/subsystems/conversation.zh.md
  - docs/subsystems/session-projection.zh.md
  - docs/subsystems/typert.zh.md
  - docs/subsystems/feedback.zh.md
  - docs/api-gateway.zh.md
  - packages/client/ui-slots/README.zh.md
  - packages/client/ui-message-feedback/README.zh.md
  - packages/client/ui-deliverables/README.zh.md
  - packages/client/ui-trajectory/src/client/watch-tool-result.ts
  - packages/client/ui-trajectory/README.md
  - packages/client/ui-trajectory/tests/watch-tool-result.client.spec.ts
  - docs/upgrade-guide/v0.3.0-alpha.1/client-ui-rewind-removed/guide.zh.md
  - docs/user/guide/computer-use.zh.md
  - docs/user/guide/computer-use-mcp.zh.md
  - packages/client/ui-session-panel/src/client/SessionPanel.tsx
  - packages/client/ui-session-panel/tests/components.client.spec.tsx
  - packages/computer-use/app-cast/README.zh.md
  - packages/client/ui-chat/src/client/conversation-nodes/turn-tail.ts
  - packages/client/ui-chat/src/client/chat/TurnTailNodeView.tsx
  - packages/client/ui-layout/README.zh.md
  - docs/core-guidelines/frontend.zh.md
---

# Web Client 架构

> **Preview 状态**：本页包含继承稿；本轮只复核 v0.4.0-rc.1 至 v0.4.0-rc.2 影响面；继承正文和图示未逐段重审。升级先读[版本演进](/whitepaper/v0.4.0-rc.2/evolution)。

## v0.4.0-rc.2：已关闭轮次可分叉，样式重算收窄

- **会话分叉按钮**：轮次尾部的分叉不再要求关闭回复必须是该轮最后一条可见内容。只要轮次已持久关闭、存在带文本的关闭回复，并且结束原因不是崩溃中断 `interrupted`，就可以从该 turn-tail 分叉。手动停止后若后面还有工具结果、重试或中断思考，按钮应可用。没有关闭回复，或 `turn/end.reason.kind === 'interrupted'` 时，按钮仍显示但不可用。Host 仍按真实 `turn/end` seq 裁剪；这不改变 Session Fork 的稳定前缀语义。[turn-tail](https://github.com/deepseek-ai/deepseek-harness/blob/29eacede0b60be1d4943f53ab40854d55a207ffd/packages/client/ui-chat/src/client/conversation-nodes/turn-tail.ts) · [TurnTail 视图](https://github.com/deepseek-ai/deepseek-harness/blob/29eacede0b60be1d4943f53ab40854d55a207ffd/packages/client/ui-chat/src/client/chat/TurnTailNodeView.tsx)。
- **布局与侧栏样式范围**：macOS 窗口留白停在对话标题行，不再向正文传递；Windows 标题栏菜单、全屏偏移和侧栏样式范围收窄；隐藏的单栏右侧栏在 resize 时不再重放滑动。这些是客户端渲染范围优化，Host 权威状态不变。[布局 README](https://github.com/deepseek-ai/deepseek-harness/blob/29eacede0b60be1d4943f53ab40854d55a207ffd/packages/client/ui-layout/README.zh.md) · [前端指南 F.2](https://github.com/deepseek-ai/deepseek-harness/blob/29eacede0b60be1d4943f53ab40854d55a207ffd/docs/core-guidelines/frontend.zh.md)。

## v0.4.0-rc.1：搜索、任务列表和电脑操作说明

- **会话搜索**：侧边栏可搜索标题、正文、思考和工具调用。客户端改走流式 `session/searchStream`，服务由 `ctx.sessionSearch` 提供。[搜索指南](https://github.com/deepseek-ai/deepseek-harness/blob/29eacede0b60be1d4943f53ab40854d55a207ffd/docs/upgrade-guide/v0.4.0-alpha.2/session-search-service/guide.zh.md)。
- **后台任务列表**：尚未转入后台的前台命令不再出现在列表中，并优先显示任务描述。
- **Computer Use 说明**：默认通过 `computer-use` skill 按需加载完整 API 与平台规则，系统提示词只保留加载指引。发布说明里的 `cua` 指操作面，skill 注册名是 `computer-use`。[CUA README](https://github.com/deepseek-ai/deepseek-harness/blob/29eacede0b60be1d4943f53ab40854d55a207ffd/packages/computer-use/cua/README.zh.md)。
- **文件预览**：侧栏代码预览固定使用只读 CodeMirror，旧 `newFilePreview` 开关不再生效。

## RC.3：区分插件开关、应用授权和预览

- **自动电脑操作**：上游已把桌面能力放进内置插件配置；macOS 和 Windows 上未显式关闭的受支持配置默认启用。启用组件不等于已授予系统或目标应用权限，升级也不应扩大既有授权。见[上游使用与权限说明](https://github.com/deepseek-ai/deepseek-harness/blob/29eacede0b60be1d4943f53ab40854d55a207ffd/docs/user/guide/computer-use.zh.md)。从外部 MCP 客户端接入是另一种宿主组合，使用官方 `cua-mcp` Profile；不要把它当作网页截图能力或将其启用映射到本站的插件审核。见[MCP 集成边界](https://github.com/deepseek-ai/deepseek-harness/blob/29eacede0b60be1d4943f53ab40854d55a207ffd/docs/user/guide/computer-use-mcp.zh.md)。
- **投屏与指针**：虚拟指针是实时操作反馈，不代表应用授权或执行成功。macOS 的窗口截图识别和 Windows 的窗口选择、失败或取消后的输入清理在此版本有修复；升级后用测试应用分别核对实时预览和实际窗口结果。见[投屏组件说明](https://github.com/deepseek-ai/deepseek-harness/blob/29eacede0b60be1d4943f53ab40854d55a207ffd/packages/computer-use/app-cast/README.zh.md)。
- **Session Panel**：手动展开一个活动组不再把它从自动折叠预算中移除；仅折叠到只剩标题的组不参与分配。保留足够多的活动项，再逐个切换展开，观察其他组不会随一次手动展开而重新分配。证据：[折叠计算](https://github.com/deepseek-ai/deepseek-harness/blob/29eacede0b60be1d4943f53ab40854d55a207ffd/packages/client/ui-session-panel/src/client/SessionPanel.tsx)、[组件回归](https://github.com/deepseek-ai/deepseek-harness/blob/29eacede0b60be1d4943f53ab40854d55a207ffd/packages/client/ui-session-panel/tests/components.client.spec.tsx)。

## RC.1：旧界面的 Rewind 扩展需要复核

安装过实验性 Rewind bundle 或依赖其 Remote / 界面的客户端，先按 [官方 Rewind UI 迁移说明](https://github.com/deepseek-ai/deepseek-harness/blob/29eacede0b60be1d4943f53ab40854d55a207ffd/docs/upgrade-guide/v0.3.0-alpha.1/client-ui-rewind-removed/guide.zh.md) 清理旧 bundle、Patch 与 `ctx.rewind` 依赖。已存在的 Rewind 来源记录仍可读取；这次移除不等于 Session 恢复或 Fork 被移除。

理解 DSH Web Client 的关键，不是记住 React 组件，而是先回答三个问题：**权威状态在哪里、浏览器拿到的是什么、断线以后谁负责恢复**。结论是：Host 拥有业务真相，Client Model 维护可替换的浏览器投影，React 只消费投影并发出命令。

## 六层所有权

| 层 | 主要 owner | 它负责什么 | 不负责什么 |
| --- | --- | --- | --- |
| Host | 业务 Service / Host Controller | 持久化、Mutation 顺序、访问策略、Stream 生产 | React 展示状态 |
| Connection / API Gateway | Transport 与 Remote assembly | request correlation、Remote dispatch、logical stream、取消 | 业务状态真相 |
| Client Model | Session / Workspace Client Model | 浏览器侧 identity、baseline、增量合并、observable snapshot | 最终业务决策 |
| UI Adapter | `ui-session` / `ui-workspace` | 把 Model 转成标准 Slot source / hook | 复制一套业务 store |
| Conversation / Presentation | Conversation target 与功能 UI | 把 Session Event 组装成 Chat / Trajectory 等视图 | 修改 Host 事实 |
| Slots / React | `ui-slots` / renderer / layout | 生命周期组合与最终渲染 | 直接持有 Transport 或 Host Service |

依赖方向始终是：

```mermaid id=web-client-flow
flowchart LR
  H["Host 权威状态"] --> R["Remote / Stream"]
  R --> M["Client Model"]
  M --> U["UI Adapter"]
  U --> C["Conversation / Presentation"]
  C --> S["Typed Slots"]
  S --> V["React UI"]
  V -. "command / callback" .-> R
  R -. "authoritative mutation" .-> H
```

这条链最重要的约束是：**投影可以被替换，权威状态不能倒置**。浏览器即使暂时保留旧值，也不能因为本地 UI 已更新就假设 Host Mutation 已成功。

## 一次用户操作怎样走完

以“用户在浏览器向当前 Session 发送一条消息”为例：

1. React 组件通过 Slot owner、Adapter 或注入的 Client Service 发出 command；
2. Client Service 调用生成的 Remote method，而不是直接改 Session Event window；
3. Host Controller 校验当前 Session、权限与请求参数，并执行权威 Mutation；
4. 持久 Session 事实进入 Session Log，瞬态控制状态进入对应 Host stream；
5. Remote logical stream 把新 baseline / increment 或 Event 送回浏览器；
6. Client Model 按自身语义合并，必要时替换旧 generation 的 projection；
7. Conversation 根据 Session Event 重新组装 target snapshot；
8. Slot / React 只渲染最新 snapshot。

因此排障时要先判断问题停在哪一层：**command 没发出、Host 没提交、stream 没回来、Client 没合并，还是 UI 没渲染**。不要把所有 Web 问题都归因到 React。

## Remote 与 Stream 不是同一类接口

Typert Remote 适合一次请求—一次结果的命令；Session Event、控制状态与 Workspace 变化则由 logical stream 承载。两者可以复用同一 Connection，但恢复语义不同。

| 数据类型 | 首选机制 | 断线后的恢复方式 |
| --- | --- | --- |
| 一次性业务命令 | Remote method | 调用方根据失败结果决定是否重试 |
| 持久 Session 历史 | `follow()` / `page()` | 新 generation 用 opening snapshot 替换窗口，再按 seq 续接；gap 用 page repair |
| Session control / Workspace state | snapshot stream | 保留最后值，重连后由新 baseline 原子替换 |
| 普通 forwarded notification | event forwarding | 不 replay；错过即错过 |

如果某个领域要求断线后可靠恢复，就必须自己提供 baseline、cursor 或 query；不存在一个全局 `resync()` 能自动恢复所有浏览器状态。

## Client Model 不是第二份业务真相

Session Client 维护事件窗口、分页、Follow、Queue、Projection 与 Control State；Workspace Client 维护 Workspace rows、顺序和导航相关状态。这些对象负责浏览器侧 identity 和竞态合并，但最终 Mutation outcome 仍由 Host 决定。

一个常见错误是让组件在本地 store 中再复制一份 Session / Workspace 状态，然后同时监听 Remote。这样会产生第三套时序：Host、Client Model、Component Store。正确做法是让 UI Adapter 消费既有 Model，领域派生状态进入 Projection / Conversation，而不是在组件里重新实现状态机。

## Conversation 负责“解释事件”，不是拥有事件

Conversation 把持久 Session Event 与实时 Assistant chunk 关联成稳定 Context，再由 Chat、Trajectory 等 target 分别生成自己的 snapshot。聊天气泡只是最终 renderer，不是会话模型本身。

这条边界带来两个直接结果：

- 新增一种 Session 事件展示，应优先考虑 Conversation Definition / target builder，而不是在某个气泡组件里直接扫原始 Event；
- 重连与分页历史必须能经过同一条 Conversation 重放路径，否则实时 UI 与历史 UI 会分叉。

## Slot 决定 UI 生命周期

`ui-slots` 提供 `single`、`list`、`keyed`、`chain` 四种组合形态。注册项归属于 Cordis 生命周期；父 Entry 销毁时，其 Child Slot 与贡献会一起撤销。

当前主区域使用 root-scoped keyed `main` Slot：`conversation` 是主会话 key，`sidebar.panellist` 提供与主面板 id 对应的入口。新增产品级全局面板时，应同时注册主区内容和导航入口；增强现有会话 Header、Composer 或 Chat 时，则进入 `main.conversation` 下的子 Slot。

跨功能 UI 通过 Slot 组合，跨功能行为通过 Cordis Service。功能插件可以 `import type` 共享声明，但不应运行时导入另一个功能插件的组件或状态来建立隐式依赖。

## 一张表定位常见故障

| 症状 | 第一现场 | 权威证据 | 常见错误判断 |
| --- | --- | --- | --- |
| 点击后无动作 | Component callback / Client Service | Remote 调用是否发出 | 先怀疑 Host |
| RPC 成功但界面不变 | Host stream → Client Model | 新 baseline / increment 是否到达并合并 | 直接手动改 React state |
| 重连后数据回退 | logical stream / generation | opening baseline 与 cursor / seq | 把旧本地 snapshot 当真相 |
| Chat 实时正常、刷新后缺失 | Session Event / Conversation replay | 持久 Event 是否存在 | 认为 live chunk 等于持久事实 |
| 插件卸载后 UI 残留 | Slot lifecycle | registration 是否归属正确 scope | 用全局 React registry 绕过 Slot |

## 扩展时怎么选入口

新增 Host 业务能力，先定义 Service / Controller，再通过生成 Remote 或 stream 暴露；新增浏览器领域状态，在 Client Model 中维护；新增 Session 呈现，进入 Conversation；新增布局或面板贡献，进入 Slot。

如果实现需要让 React 组件直接拿 `ctx`、Transport object 或另一个功能插件的内部 store，通常说明边界选错了。继续排查时，从 `docs/subsystems/web-client.zh.md` 的所有权表和数据通路开始，再分别下钻 API Gateway、Client Modules、Conversation 与 Slots。

## 轨迹检查器：实时原始值不等于历史记录

Tool Result 需要分两层核对：卡片和摘要消费已渲染内容；检查器的 Result 页签可以另外订阅当前选中的原始 JSON 值。客户端按 Session 与事件序号订阅，切换检查对象或销毁面板时释放订阅；连接失败或流结束会清除实时值。历史、失败、已逐出或卸载的结果不保证有原始值，但仍可展示已记录的渲染内容。

排障时先问“正在看实时工具调用，还是回看的持久记录”。不要因为渲染摘要可见就认定任意历史结果能恢复完整原始 JSON；也不要把 UI 的格式化或隐藏当成模型回传内容的数据保护。

参考（上一版细节，未随本版重审）：[选中结果的订阅与清理](https://github.com/deepseek-ai/deepseek-harness/blob/29eacede0b60be1d4943f53ab40854d55a207ffd/packages/client/ui-trajectory/src/client/watch-tool-result.ts#L10-L43) · [轨迹 UI 契约](https://github.com/deepseek-ai/deepseek-harness/blob/29eacede0b60be1d4943f53ab40854d55a207ffd/packages/client/ui-trajectory/README.md#L58-L66) · [订阅生命周期测试](https://github.com/deepseek-ai/deepseek-harness/blob/29eacede0b60be1d4943f53ab40854d55a207ffd/packages/client/ui-trajectory/tests/watch-tool-result.client.spec.ts)。
