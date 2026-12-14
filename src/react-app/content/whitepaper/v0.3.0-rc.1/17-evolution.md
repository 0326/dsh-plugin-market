---
title: 版本演进
chapter_id: evolution
slug: evolution
dsh_version: v0.3.0-rc.1
upstream_tag: dsh-v0.3.0-rc.1
upstream_commit: bb6cdc38265d7e445b9ae6e18ff025cc918a9b87
status: draft
verified_at: 2026-12-14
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
---
# 版本演进

> **Preview** · 从 `v0.2.2-rc.5`（`9c2670d3`）迁移到 `v0.3.0-rc.1`（`bb6cdc38`）。本页是升级清单，不表示所有继承章节已逐段重审，也不代表生产环境已经升级。

## 先决定你是否需要改代码

| 你维护的代码 | 旧集成可能依赖 | RC.1 的变化 | 最小验收 |
| --- | --- | --- | --- |
| CLI / 宿主 / 部署配置 | 旧 Node 或声明式 agents | 上游要求 `^24.22.3 \|\| >=26.13.1`；默认循环的 `agents` 字段已移除 | 在真实启动环境核对 Node；用迁移后的 Profile 启动，创建测试会话 |
| 宿主、SDK 或自定义循环 | 直接调用旧 `ctx.agentLoop` 的工厂方法，或混淆存储数据与在线实例 | 创建／恢复从 `ctx.agents` 进入；调用方持有可释放的 handle；Session Store 实现 `ctx.sessions` | 新建、恢复、监听器失败、释放各跑一次，不残留 live Agent / Session |
| Tool 或自定义执行器 | `setExecutor()`、按 Step 的 `when`、按名称查询所有定义 | 按 Scope 选 Native/PTC 根；有些定义只有程序绑定，状态型工具由提供方更新 | 同一工具过 Native 直调与 PTC 程序路径，撤下时验证不可调用 |
| 模型及 Web 集成 | 模型地址等于搜索或抓取地址 | `ctx.deepseekAuth` 共享凭据解析，但 Search / Fetch 分别选服务和计费 | 用合成文本测试三路目的地及禁用状态；不记录 Key |
| 自定义 Web UI | 旧 Rewind 扩展与界面 | 上游移除了实验性 Rewind bundle、Remote 与界面；不要与 Session 恢复混作一条 | 找出依赖旧覆盖入口的代码和测试，按指南替换再验收 |

## 推荐顺序

1. **启动前**：检查 Node、Profile 和插件组合。保存旧配置副本，先在测试 Session 验证创建、恢复和释放。[启动装配](/whitepaper/v0.3.0-rc.1/boot-config) · [Agent Core](/whitepaper/v0.3.0-rc.1/agent-core) · [Session 状态](/whitepaper/v0.3.0-rc.1/session-state)。
2. **接工具时**：同时确认注册归属和模型入口。补 Native/PTC 两条路径，再验证重复名、卸载和缺 root 的失败。[插件开发](/whitepaper/v0.3.0-rc.1/plugin-development)。
3. **接真实数据前**：分开验证模型、搜索、抓取；上线后仍按部署自己的权限和出站策略验收。[Web 能力](/whitepaper/v0.3.0-rc.1/core-capabilities) · [安全与权限](/whitepaper/v0.3.0-rc.1/security-permissions)。
4. **最后验客户端**：核对 Rewind 依赖和相关测试；若使用 Git 插件源，私有仓的访问与安装另用测试仓验证。这是上游插件市场的能力，不是本站扫描器兼容性保证。

## 固定证据与范围

- 运行时：[Agent 创建迁移指南](https://github.com/deepseek-ai/deepseek-harness/blob/bb6cdc38265d7e445b9ae6e18ff025cc918a9b87/docs/upgrade-guide/v0.2.3-alpha.4/agent-creation-registry/guide.md) · [Node engines](https://github.com/deepseek-ai/deepseek-harness/blob/bb6cdc38265d7e445b9ae6e18ff025cc918a9b87/package.json) · [AgentFactory / AgentHandle](https://github.com/deepseek-ai/deepseek-harness/blob/bb6cdc38265d7e445b9ae6e18ff025cc918a9b87/packages/core/agent/src/index.ts) · [AgentLoop](https://github.com/deepseek-ai/deepseek-harness/blob/bb6cdc38265d7e445b9ae6e18ff025cc918a9b87/packages/core/agent-loop/src/index.ts) · [SessionStore](https://github.com/deepseek-ai/deepseek-harness/blob/bb6cdc38265d7e445b9ae6e18ff025cc918a9b87/packages/core/session/src/store.ts)。
- 插件：[根注册表迁移](https://github.com/deepseek-ai/deepseek-harness/blob/bb6cdc38265d7e445b9ae6e18ff025cc918a9b87/docs/upgrade-guide/v0.2.3-alpha.2/tool-registry-roots/guide.zh.md) · [Tools 服务](https://github.com/deepseek-ai/deepseek-harness/blob/bb6cdc38265d7e445b9ae6e18ff025cc918a9b87/packages/core/tools/src/index.ts) · [Git 来源入口校验](https://github.com/deepseek-ai/deepseek-harness/blob/bb6cdc38265d7e445b9ae6e18ff025cc918a9b87/packages/boot/plugin-market/src/index-url.ts)。
- 鉴权与客户端：[DeepSeek Auth](https://github.com/deepseek-ai/deepseek-harness/blob/bb6cdc38265d7e445b9ae6e18ff025cc918a9b87/packages/account/deepseek-auth/src/index.ts) · [Web 选路配置](https://github.com/deepseek-ai/deepseek-harness/blob/bb6cdc38265d7e445b9ae6e18ff025cc918a9b87/packages/web/web-deepseek-api/src/index.ts) · [Rewind UI 指南](https://github.com/deepseek-ai/deepseek-harness/blob/bb6cdc38265d7e445b9ae6e18ff025cc918a9b87/docs/upgrade-guide/v0.3.0-alpha.1/client-ui-rewind-removed/guide.zh.md)。
- [官方 Release](https://github.com/deepseek-ai/deepseek-harness/releases/tag/dsh-v0.3.0-rc.1) · [两端固定提交对比](https://github.com/deepseek-ai/deepseek-harness/compare/9c2670d3bce5275e0d1610272958121af87787bb...bb6cdc38265d7e445b9ae6e18ff025cc918a9b87)。
- 当前完成源码与文档核对；上述目标部署的真实模型、真实插件安装、持久化和出站测试未运行。保留原有独立快照与已发布版本。
