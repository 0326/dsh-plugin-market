---
title: 版本演进
chapter_id: evolution
slug: evolution
dsh_version: v0.3.0-rc.2
upstream_tag: dsh-v0.3.0-rc.2
upstream_commit: 3c8592f5417a5cb74e52832ac656260f3a3b58ee
status: draft
verified_at: 2026-12-15
sources:
  - package.json
  - packages/core/agent/src/index.ts
  - packages/core/agent-loop/src/index.ts
  - packages/core/session/src/store.ts
  - packages/core/session-store/src/index.ts
  - packages/core/tools/src/index.ts
  - docs/upgrade-guide/v0.2.3-alpha.2/tool-registry-roots/guide.zh.md
  - packages/account/deepseek-auth/src/index.ts
  - packages/web/web-deepseek-api/src/index.ts
  - docs/upgrade-guide/v0.3.0-alpha.1/client-ui-rewind-removed/guide.zh.md
  - packages/boot/plugin-market/src/index-url.ts
  - packages/core/tool-registry-native/src/index.ts
  - packages/core/tool-registry-ptc/src/index.ts
  - packages/core/agent-loop/tests/loop.spec.ts
  - packages/boot/app-boot/src/migrate-cua.ts
  - packages/boot/app-boot/tests/profile.spec.ts
  - docs/user/guide/computer-use.zh.md
  - docs/user/guide/computer-use-mcp.zh.md
  - packages/client/ui-session-panel/src/client/SessionPanel.tsx
  - packages/client/ui-session-panel/tests/components.client.spec.tsx
  - .github/workflows/cua-helper-package-windows.yml
  - docs/upgrade-guide/v0.3.0-rc.2/cua-native-cleanup/guide.zh.md
  - docs/upgrade-guide/v0.3.0-rc.1/cua-bundle-retired/guide.zh.md
---
# 版本演进

> **Preview** · 从 `v0.2.2-rc.5`（`9c2670d3`）迁移到 `v0.3.0-rc.2`（`3c8592f5`）。本页是升级清单，不表示所有继承章节已逐段重审，也不代表生产环境已经升级。

## 已经在 RC.1：这次不是重做运行时迁移

本轮起点是 `v0.3.0-rc.1`（`bb6cdc38`），目标是 `v0.3.0-rc.2`（`3c8592f5`）。以下几项需按你的使用场景验证；从 RC.5 或更早升级，再读下节。历史行为参阅[RC.1 固定版](/whitepaper/v0.3.0-rc.1/overview)。

| 你看到的情况 | RC.2 的实际变化 | 升级时做什么 |
| --- | --- | --- |
| 旧 Profile 仍传 `agent-loop.agents` | RC.1 拒绝该字段；RC.2 接受并忽略，非空配置发出弃用警告，不会重建 Agent | 在配置副本里试启动，确认宿主通过 `ctx.agents` 显式创建或恢复；不要把启动成功等同于业务恢复。[循环入口](https://github.com/deepseek-ai/deepseek-harness/blob/3c8592f5417a5cb74e52832ac656260f3a3b58ee/packages/core/agent-loop/src/index.ts) · [回归用例](https://github.com/deepseek-ai/deepseek-harness/blob/3c8592f5417a5cb74e52832ac656260f3a3b58ee/packages/core/agent-loop/tests/loop.spec.ts) |
| 旧 Profile 选中过独立自动电脑操作 bundle | 迁移先保存内置项配置，再更新 manifest；保留显式开关，单独残留依赖不会启用功能 | 备份 Profile，确认迁移后开关与权限符合预期，比较两次启动结果。新装用户从内置插件入口开启；已有授权与系统边界分别核对。[迁移实现](https://github.com/deepseek-ai/deepseek-harness/blob/3c8592f5417a5cb74e52832ac656260f3a3b58ee/packages/boot/app-boot/src/migrate-cua.ts) · [迁移用例](https://github.com/deepseek-ai/deepseek-harness/blob/3c8592f5417a5cb74e52832ac656260f3a3b58ee/packages/boot/app-boot/tests/profile.spec.ts) |
| 集成 MCP 或使用 Windows 的 npm 辅助程序 | 新增官方 `cua-mcp` Profile；Windows 发布流程有签名与验证步骤，本地源码构建不是同一产物 | MCP 按官方前提验证宿主与权限；Windows 核对实际分发产物，不把流程配置说成所有本地二进制都已签名。[MCP 说明](https://github.com/deepseek-ai/deepseek-harness/blob/3c8592f5417a5cb74e52832ac656260f3a3b58ee/docs/user/guide/computer-use-mcp.zh.md) · [Windows 发布工作流](https://github.com/deepseek-ai/deepseek-harness/blob/3c8592f5417a5cb74e52832ac656260f3a3b58ee/.github/workflows/cua-helper-package-windows.yml) |
| 会话面板中多个活动组同屏 | 手动展开不再改变自动折叠预算 | 用多组活动核对手动展开不会重新分配其他组。[面板实现](https://github.com/deepseek-ai/deepseek-harness/blob/3c8592f5417a5cb74e52832ac656260f3a3b58ee/packages/client/ui-session-panel/src/client/SessionPanel.tsx) |
| 曾编译实验版，源码仓库清理中止 | 旧实验目录可能残留原生构建产物；全新克隆不受这项残留影响 | 按[官方清理说明](https://github.com/deepseek-ai/deepseek-harness/blob/3c8592f5417a5cb74e52832ac656260f3a3b58ee/docs/upgrade-guide/v0.3.0-rc.2/cua-native-cleanup/guide.zh.md)只处理确认的旧产物，保留现用目录和本地源码。 |

[官方 RC.2 Release](https://github.com/deepseek-ai/deepseek-harness/releases/tag/dsh-v0.3.0-rc.2) · [RC.1 → RC.2 固定提交差异](https://github.com/deepseek-ai/deepseek-harness/compare/bb6cdc38265d7e445b9ae6e18ff025cc918a9b87...3c8592f5417a5cb74e52832ac656260f3a3b58ee)。

## 先决定你是否需要改代码

| 你维护的代码 | 旧集成可能依赖 | 到 RC.2 的变化 | 最小验收 |
| --- | --- | --- | --- |
| CLI / 宿主 / 部署配置 | 旧 Node 或声明式 agents | 上游要求 `^24.22.3 \|\| >=26.13.1`；旧 `agents` 仅为兼容读取，忽略且不创建实例 | 在真实启动环境核对 Node；用迁移后的 Profile 启动，创建测试会话 |
| 宿主、SDK 或自定义循环 | 直接调用旧 `ctx.agentLoop` 的工厂方法，或混淆存储数据与在线实例 | 创建／恢复从 `ctx.agents` 进入；调用方持有可释放的 handle；Session Store 实现 `ctx.sessions` | 新建、恢复、监听器失败、释放各跑一次，不残留 live Agent / Session |
| Tool 或自定义执行器 | `setExecutor()`、按 Step 的 `when`、按名称查询所有定义 | 按 Scope 选 Native/PTC 根；有些定义只有程序绑定，状态型工具由提供方更新 | 同一工具过 Native 直调与 PTC 程序路径，撤下时验证不可调用 |
| 模型及 Web 集成 | 模型地址等于搜索或抓取地址 | `ctx.deepseekAuth` 共享凭据解析，但 Search / Fetch 分别选服务和计费 | 用合成文本测试三路目的地及禁用状态；不记录 Key |
| 自定义 Web UI | 旧 Rewind 扩展与界面 | 上游移除了实验性 Rewind bundle、Remote 与界面；不要与 Session 恢复混作一条 | 找出依赖旧覆盖入口的代码和测试，按指南替换再验收 |

## 推荐顺序

1. **启动前**：检查 Node、Profile 和插件组合。保存旧配置副本，先在测试 Session 验证创建、恢复和释放。[启动装配](/whitepaper/v0.3.0-rc.2/boot-config) · [Agent Core](/whitepaper/v0.3.0-rc.2/agent-core) · [Session 状态](/whitepaper/v0.3.0-rc.2/session-state)。
2. **接工具时**：同时确认注册归属和模型入口。补 Native/PTC 两条路径，再验证重复名、卸载和缺 root 的失败。[插件开发](/whitepaper/v0.3.0-rc.2/plugin-development)。
3. **接真实数据前**：分开验证模型、搜索、抓取；上线后仍按部署自己的权限和出站策略验收。[Web 能力](/whitepaper/v0.3.0-rc.2/core-capabilities) · [安全与权限](/whitepaper/v0.3.0-rc.2/security-permissions)。
4. **最后验客户端**：核对 Rewind 依赖和相关测试；若使用 Git 插件源，私有仓的访问与安装另用测试仓验证。这是上游插件市场的能力，不是本站扫描器兼容性保证。

## 固定证据与范围

- 运行时：[Agent 创建迁移指南](https://github.com/deepseek-ai/deepseek-harness/blob/3c8592f5417a5cb74e52832ac656260f3a3b58ee/docs/upgrade-guide/v0.2.3-alpha.4/agent-creation-registry/guide.md) · [Node engines](https://github.com/deepseek-ai/deepseek-harness/blob/3c8592f5417a5cb74e52832ac656260f3a3b58ee/package.json) · [AgentFactory / AgentHandle](https://github.com/deepseek-ai/deepseek-harness/blob/3c8592f5417a5cb74e52832ac656260f3a3b58ee/packages/core/agent/src/index.ts) · [AgentLoop](https://github.com/deepseek-ai/deepseek-harness/blob/3c8592f5417a5cb74e52832ac656260f3a3b58ee/packages/core/agent-loop/src/index.ts) · [SessionStore](https://github.com/deepseek-ai/deepseek-harness/blob/3c8592f5417a5cb74e52832ac656260f3a3b58ee/packages/core/session/src/store.ts)。
- 插件：[根注册表迁移](https://github.com/deepseek-ai/deepseek-harness/blob/3c8592f5417a5cb74e52832ac656260f3a3b58ee/docs/upgrade-guide/v0.2.3-alpha.2/tool-registry-roots/guide.zh.md) · [Tools 服务](https://github.com/deepseek-ai/deepseek-harness/blob/3c8592f5417a5cb74e52832ac656260f3a3b58ee/packages/core/tools/src/index.ts) · [Git 来源入口校验](https://github.com/deepseek-ai/deepseek-harness/blob/3c8592f5417a5cb74e52832ac656260f3a3b58ee/packages/boot/plugin-market/src/index-url.ts)。
- 鉴权与客户端：[DeepSeek Auth](https://github.com/deepseek-ai/deepseek-harness/blob/3c8592f5417a5cb74e52832ac656260f3a3b58ee/packages/account/deepseek-auth/src/index.ts) · [Web 选路配置](https://github.com/deepseek-ai/deepseek-harness/blob/3c8592f5417a5cb74e52832ac656260f3a3b58ee/packages/web/web-deepseek-api/src/index.ts) · [Rewind UI 指南](https://github.com/deepseek-ai/deepseek-harness/blob/3c8592f5417a5cb74e52832ac656260f3a3b58ee/docs/upgrade-guide/v0.3.0-alpha.1/client-ui-rewind-removed/guide.zh.md)。
- [官方 Release](https://github.com/deepseek-ai/deepseek-harness/releases/tag/dsh-v0.3.0-rc.2) · [两端固定提交对比](https://github.com/deepseek-ai/deepseek-harness/compare/9c2670d3bce5275e0d1610272958121af87787bb...3c8592f5417a5cb74e52832ac656260f3a3b58ee)。
- 当前完成源码与文档核对；上述目标部署的真实模型、真实插件安装、持久化和出站测试未运行。保留原有独立快照与已发布版本。
