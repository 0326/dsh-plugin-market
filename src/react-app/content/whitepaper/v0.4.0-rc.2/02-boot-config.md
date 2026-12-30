---
title: 启动与配置组装
chapter_id: boot-config
slug: boot-config
dsh_version: v0.4.0-rc.2
upstream_tag: dsh-v0.4.0-rc.2
upstream_commit: 29eacede0b60be1d4943f53ab40854d55a207ffd
status: draft
verified_at: 2026-12-30
sources:
  - docs/architecture.zh.md
  - packages/boot/README.zh.md
  - packages/bundle/README.zh.md
  - package.json
  - packages/core/agent-loop/src/index.ts
  - packages/boot/app-boot/src/migrate-cua.ts
  - packages/boot/app-boot/tests/profile.spec.ts
  - packages/core/agent-loop/tests/loop.spec.ts
  - docs/upgrade-guide/v0.3.0-rc.2/cua-default-enabled/guide.zh.md
  - docs/upgrade-guide/v0.3.0-rc.4/credentials-required-at-startup/guide.zh.md
  - docs/upgrade-guide/v0.4.0-alpha.2/cua-helper-build/guide.zh.md
---

# 启动与配置组装

> **Preview 状态**：本页包含继承稿；本轮只复核 v0.4.0-rc.1 至 v0.4.0-rc.2 影响面；继承正文和图示未逐段重审。升级先读[版本演进](/whitepaper/v0.4.0-rc.2/evolution)。

## v0.4.0-rc.1 启动前检查

启用了 `credentials` 条目的 Profile，若凭据文件无效或不可读，启动会打印 `startup failed` 并以退出码 1 结束，不再带着空凭据继续跑。先修正 `$DSH_HOME/.credentials.yaml`，或在必须无凭据存储的组合里显式禁用该条目。[凭据指南](https://github.com/deepseek-ai/deepseek-harness/blob/29eacede0b60be1d4943f53ab40854d55a207ffd/docs/upgrade-guide/v0.3.0-rc.4/credentials-required-at-startup/guide.zh.md)。

从源码启动时，Computer Use 提供方改为加载预构建辅助程序，不再在启用时现场编译。先运行官方构建，再打开能力。[辅助程序指南](https://github.com/deepseek-ai/deepseek-harness/blob/29eacede0b60be1d4943f53ab40854d55a207ffd/docs/upgrade-guide/v0.4.0-alpha.2/cua-helper-build/guide.zh.md)。

## RC.3 升级前检查

先用 [上游 engines](https://github.com/deepseek-ai/deepseek-harness/blob/29eacede0b60be1d4943f53ab40854d55a207ffd/package.json) 检查 CLI、CI 和宿主启动器实际找到的 Node 版本。`^24.22.3` 仅覆盖满足下限的 24.x，不能把 `24.x` 或 `>=24` 当作等价。检查旧 Profile / Patch 是否给 `agent-loop` 配了声明式 `agents`；[目标 schema](https://github.com/deepseek-ai/deepseek-harness/blob/29eacede0b60be1d4943f53ab40854d55a207ffd/packages/core/agent-loop/src/index.ts) 在 RC.2 接受但忽略该字段；RC.1 原来会拒绝它。默认循环只对非空数组或其他真值发出弃用警告。把创建和恢复移到宿主的服务调用，不能只删配置就期待旧 Agent 自动出现。迁移前保留原 Profile 和测试副本，先用临时 Session 做启动验证。

在 macOS / Windows 的受支持组合中，未指定 `ui-cua.enabled` 的 Profile 随 RC.3 默认加载自动电脑操作；显式 `false` 仍生效。想保留旧默认值，在当前 Profile 的内置插件配置关闭开关并重启，再核对标准会话的工具列表。应用授权和系统输入限制不随默认开关变化。见[官方迁移说明](https://github.com/deepseek-ai/deepseek-harness/blob/29eacede0b60be1d4943f53ab40854d55a207ffd/docs/upgrade-guide/v0.3.0-rc.2/cua-default-enabled/guide.zh.md)。

若旧 Profile 显式选中过独立 CUA bundle，RC.2 会先迁移本地 Patch、再移除旧引用。已经明确设置的开关值不被覆盖；已有 Web 组合时复用其内置项，自定义组合才可能补入所需行。只在依赖里残留该包并不等于用户曾开启能力。先备份 Profile，用副本验证第二次启动不会重复写入；无效 Patch 可能阻止迁移，先修复语法，不手工猜填权限。证据：[迁移实现](https://github.com/deepseek-ai/deepseek-harness/blob/29eacede0b60be1d4943f53ab40854d55a207ffd/packages/boot/app-boot/src/migrate-cua.ts)、[迁移回归用例](https://github.com/deepseek-ai/deepseek-harness/blob/29eacede0b60be1d4943f53ab40854d55a207ffd/packages/boot/app-boot/tests/profile.spec.ts)。

DSH 启动的结果不是一个固定内核加若干插件，而是一棵由 Profile、Bundle 与 Patch 共同组装出的 Cordis Plugin Tree。CLI 总是启动一个具名 Profile，Profile 决定本次进程包含哪些能力。

## 启动链路

```mermaid id=boot-composition
flowchart LR
  CLI["dsh --profile <name>"] --> P["具名 Profile"]
  P --> B["Bundle + Patch 叠加"]
  B --> L["Cordis Loader"]
  L --> T["运行中的 Plugin Tree"]
  H["Harness Home Patch"] --> B
  C["CLI --patch"] --> B
```

## 启动层次

`packages/boot` 提供应用启动粘合层。`app-boot` 负责读取环境、解析 Harness Home、加载 Profile 与 Patch，并把最终 `cordis.yml` 交给 Cordis Loader；`cmdline` 让具体应用拥有自己的 CLI 参数与退出语义。

官方 Profile 的基础关系如下：

| Profile | 组合方式 | 主要用途 |
| --- | --- | --- |
| `web` | `dsh-base` + Web bundle | 浏览器产品 |
| `headless` | `dsh-base` + Headless bundle | 一次性命令行任务 |
| `sdk` | `dsh-base` + SDK bundle | JSON-RPC stdio 服务 |
| `acp` | `dsh-base` + ACP bundle | Agent Client Protocol 自动化 |
| `sdk-minimal` | 独立完整 bundle | 最小 SDK 运行时 |

## Bundle 与 Patch

Bundle 是可安装的配置层，不是运行时 Service。每个 Bundle 通过 `dsh.bundle.patch` 贡献 Cordis 配置行；Profile 按顺序叠加 Bundle，再继续应用更高优先级的 Patch。

官方架构给出的层级顺序是：

1. Profile 声明的 Bundles，按顺序应用；
2. Profile 自身 `cordis.patch.yml`；
3. Harness Home 级 Patch；
4. CLI `--patch`。

后层用于定制前层，而不是复制一套完整 Profile。树外 Bundle 可以安装到指定 Profile，使业务能力以组合层方式加入，而不修改 DSH 仓库。

## 启动配置与运行时扩展不是一回事

需要“每次启动都存在”的能力，应进入 Profile / Bundle / Patch。需要“只对一个 Session 或 Agent 生效”的能力，应使用 Agent Preset 或 Agent Scope。需要“进程运行后临时定义、启动、停止”的动态代码，则属于 Extensions 子系统。

这三类机制分别解决部署组合、Agent 组合、实时自修改，生命周期不同，不应互相替代。

## 静态与可重载边界

在本版中，Web Profile 支持开发态的实时重载能力；Headless、SDK、SDK Minimal 与 ACP 的启动组合按静态方式建立。生产插件不能把 Web 开发重载当作通用运行时热插拔协议，运行时动态包由 Extensions 子系统负责。

## 开发者落点

新增一个面向所有会话的基础能力时，先判断它是否应该成为独立 Service Definition / Provider，再由 Bundle 把默认 Provider 组合进去。这样业务 Bundle 可以替换 Provider，而 Consumer 仍依赖稳定 Definition。

源码定位可从 `packages/boot/`、`packages/bundle/` 与 `docs/architecture.zh.md` 开始。
