# DSH v0.3.0-rc.1 预览核对记录

上一预览为 `dsh-v0.2.2-rc.5`（`9c2670d3bce5275e0d1610272958121af87787bb`），目标 tag 锁定为 `bb6cdc38265d7e445b9ae6e18ff025cc918a9b87`。使用两端 Git 文件树和目标源码做差异核对。保留 33 篇独立快照；继承的 7 个 Mermaid 图不改语法与渲染资产。未逐段复核的旧稿继续标为 draft；新版仍是 Preview。

## 已核对的迁移面

| 影响 | 固定源码入口 | 尚需用目标环境验收 |
| --- | --- | --- |
| Node 和旧 Profile | `package.json` 的 engines；`packages/core/agent-loop/src/index.ts` 的 Config | 启动器实际使用的 Node、旧组合迁移 |
| Agent/Session 所有权 | `packages/core/agent/src/index.ts` 的 AgentFactory / AgentHandle；`packages/core/session/src/store.ts` 的 enter / announce / flush | 失败事务、释放、持久化与恢复 |
| Tool 根注册表 | `packages/core/tools/src/index.ts`、Native/PTC 实现、官方 tool-registry-roots 指南 | 同一定义的两类调用路径、撤下与无 root |
| DeepSeek 鉴权 | `packages/account/deepseek-auth/src/index.ts`、`packages/web/web-deepseek-api/src/index.ts` 与 Base 组合 | 分开测试模型、搜索、抓取以及禁用状态 |
| Rewind 与插件来源 | 官方 Rewind UI 迁移指南、`packages/boot/plugin-market/src/index-url.ts` | 客户端扩展与实际 Git 来源安装 |

没有运行上游真实模型、插件安装或网络 E2E，不据此宣称其他产品已升级。已发布版仍是 `v0.1.5-rc.2`，Sitemap 仅收录已发布版本。

## 部署验证

访问首页、`/latest`、`/latest/overview`，确认落到 `/v0.3.0-rc.1/overview`；打开 `/v0.3.0-rc.1/evolution` 检查迁移表与 Preview 标记；确认 RC.5 和原已发布版本的固定 URL 仍可读，Sitemap 不收录 RC.1。PR 本身不修改线上入口。
