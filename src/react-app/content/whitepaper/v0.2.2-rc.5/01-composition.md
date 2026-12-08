---
title: Cordis 与组合模型
chapter_id: composition
slug: composition
dsh_version: v0.2.2-rc.5
upstream_tag: dsh-v0.2.2-rc.5
upstream_commit: 9c2670d3bce5275e0d1610272958121af87787bb
status: draft
verified_at: 2026-12-08
sources:
  - docs/architecture.zh.md
  - docs/cordis-primer.zh.md
---

# Cordis 与组合模型

> **Preview 状态**：本页为上一预览的迁移稿；只校验了版本和来源路径，正文及图示尚未逐段复核。查阅本次已核实的变化，请见[版本演进](/whitepaper/v0.2.2-rc.5/evolution)。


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
