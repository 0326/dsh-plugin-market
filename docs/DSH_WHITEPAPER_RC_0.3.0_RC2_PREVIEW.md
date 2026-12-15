# DSH v0.3.0-rc.2 白皮书预览核对

- 上一快照：`dsh-v0.3.0-rc.1`，`bb6cdc38265d7e445b9ae6e18ff025cc918a9b87`。
- 目标 tag：`dsh-v0.3.0-rc.2`，已解析为 `3c8592f5417a5cb74e52832ac656260f3a3b58ee`；以[固定提交差异](https://github.com/deepseek-ai/deepseek-harness/compare/bb6cdc38265d7e445b9ae6e18ff025cc918a9b87...3c8592f5417a5cb74e52832ac656260f3a3b58ee)复核落地行为。
- 独立保留 33 篇正文及附录、7 张原有图，沿用继承稿的 draft 标记；本轮只核对 RC.2 影响面。更新目标源码链接并核对文件存在。RC.1 的入口与快照不修改。
- 新增 RC.1 到 RC.2 的迁移表，覆盖旧 `agent-loop.agents` 的兼容读取、内置电脑操作与旧 Profile 迁移、MCP 组合与 Windows 签名边界、会话面板切换与旧构建产物。未安装或运行上游 CUA、MCP、真实 Agent 和 Windows 签名产物。
- 本 PR 设置白皮书首页以及 `/latest` 在合并部署后指向 RC.2 预览；`latestPublished` 保持 `v0.1.5-rc.2`，生产 Sitemap 仍只包含已发布版本。PR 本身不更新线上默认入口。
