---
title: Cordis 与组合模型
chapter_id: composition
slug: composition
dsh_version: v0.4.0-rc.2
upstream_tag: dsh-v0.4.0-rc.2
upstream_commit: 29eacede0b60be1d4943f53ab40854d55a207ffd
status: draft
verified_at: 2026-12-30
sources:
  - docs/architecture.zh.md
  - docs/cordis-primer.zh.md
  - vendor/cordis/src/fiber.ts
  - vendor/cordis/src/events.ts
  - docs/upgrade-guide/v0.4.0-alpha.1/cordis-associate-colon/guide.zh.md
  - docs/upgrade-guide/v0.4.0-alpha.1/cordis-event-options/guide.zh.md
  - docs/upgrade-guide/v0.4.0-alpha.2/cordis-std-timer/guide.zh.md
---

# Cordis 与组合模型

> **Preview 状态**：本页包含继承稿；本轮只复核 v0.4.0-rc.1 至 v0.4.0-rc.2 影响面；继承正文和图示未逐段重审。升级先读[版本演进](/whitepaper/v0.4.0-rc.2/evolution)。


DSH 没有需要集中修改的特权业务内核。运行中的应用是一棵 Cordis Plugin Tree，插件通过共享 Context 提供 Service、监听类型化 Event，并把注册行为纳入可逆生命周期。

## Profile、Bundle、Patch

Profile 是启动组合的入口；Bundle 是一组可分发的 Cordis 配置和代码；Patch 在更高层覆盖或插入配置行。

该版本的应用层叠顺序为：

1. Profile 声明的 Bundle，按顺序应用；
2. Profile 自己的 `cordis.patch.yml`；
3. Harness Home 级 Patch；
4. 命令行 `--patch` Overlay。

同一个 Row ID 被更高层 Patch 命中时，整份配置由更高层替换。官方默认能力与用户扩展因此使用同一套装配机制。

## 官方 Profile 结构

`web`、`headless`、`sdk` 和 `acp` 以 `dsh-base` 作为共享第一层。`dsh-base` 提供模型适配器、工具、持久化、沙箱与审批策略、设置、凭据和遥测；各应用 Bundle 再增加对应的 Web、Headless、SDK 或 ACP 入口。

`sdk-minimal` 是例外：它不应用 `dsh-base`，而是由一个 Bundle 持有完整的显式 SDK 配置树。

## v0.4.0-rc.1：Fiber 任务、关联键和监听选项

`Fiber` 现在暴露 `signal` 与 `task()`。卸载开始时 `signal` 中止；`task()` 把异步工作登记到当前 Fiber，卸载会等待这些任务结束。插件里启动的后台 Promise 若不受 Fiber 管理，卸载后仍可能继续跑。见 [Fiber 实现](https://github.com/deepseek-ai/deepseek-harness/blob/29eacede0b60be1d4943f53ab40854d55a207ffd/vendor/cordis/src/fiber.ts)。

关联服务键名由 `.` 改为 `:`，例如 `remote:goals`、`connection:authentication`。`ctx.remote.goals` 这类属性访问保持不变。当前运行时仍接受旧 `.` 键名，但这是过渡兼容。[关联键指南](https://github.com/deepseek-ai/deepseek-harness/blob/29eacede0b60be1d4943f53ab40854d55a207ffd/docs/upgrade-guide/v0.4.0-alpha.1/cordis-associate-colon/guide.zh.md)。

`ctx.on()` / `ctx.once()` 的第三参只接受 `EventOptions` 对象。旧写法 `ctx.on(name, listener, true)` 不再表示前置监听，应改为 `{ prepend: true }`。[事件选项指南](https://github.com/deepseek-ai/deepseek-harness/blob/29eacede0b60be1d4943f53ab40854d55a207ffd/docs/upgrade-guide/v0.4.0-alpha.1/cordis-event-options/guide.zh.md) · [事件实现](https://github.com/deepseek-ai/deepseek-harness/blob/29eacede0b60be1d4943f53ab40854d55a207ffd/vendor/cordis/src/events.ts)。Timer 服务键改为 `std:timer`，读取改为 `ctx.std.timer`。[Timer 指南](https://github.com/deepseek-ai/deepseek-harness/blob/29eacede0b60be1d4943f53ab40854d55a207ffd/docs/upgrade-guide/v0.4.0-alpha.2/cordis-std-timer/guide.zh.md)。

## 为什么插件可以卸载

Cordis 把注册行为作为 Effect 管理。插件创建的监听器、Service Registration 等副作用与插件生命周期绑定，卸载时对应 Effect 被撤销。

这直接约束插件设计：

- 注册能力时不绕开 Context 生命周期维护隐式全局状态；
- 扩展包依赖 Service Definition，而不是绑定具体 Provider；
- 热更新或按 Agent 挂载时，旧注册必须能够完整退出。

## Profile 与 Agent Preset 不同

Profile 决定**整个 DSH 应用进程**如何组合。Agent Preset 决定**单个 Session / Agent**挂载哪些 Tool、Prompt、Skill 与 Persona。

因此，修改部署级模型适配器、Persistence 或 Host 能力时看 Profile；让不同会话运行不同能力组合时看 Preset。

## 源码定位

组合问题优先从以下入口查：

- `docs/architecture.zh.md`：Profile / Bundle / Patch 的总体规则；
- `packages/boot/`：应用启动与 Profile 装配；
- `packages/bundle/`：官方可运行组合；
- `packages/preset/`：按 Agent 的会话级组合。
