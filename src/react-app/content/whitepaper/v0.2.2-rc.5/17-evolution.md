---
title: 版本演进
chapter_id: evolution
slug: evolution
dsh_version: v0.2.2-rc.5
upstream_tag: dsh-v0.2.2-rc.5
upstream_commit: 9c2670d3bce5275e0d1610272958121af87787bb
status: draft
verified_at: 2026-12-08
sources:
  - packages/web/web/src/index.ts
  - packages/web/web/tests/web.spec.ts
  - packages/bundle/base/cordis.patch.yml
  - docs/upgrade-guide/v0.2.2-rc.1/web-search-billing/guide.zh.md
  - packages/boot/plugin-manager/src/types.ts
  - packages/boot/plugin-manager/src/index.ts
  - packages/client/ui-trajectory/src/client/watch-tool-result.ts
  - docs/upgrade-guide/v0.2.2-rc.1/subagent-interrupt-default/guide.zh.md
  - docs/upgrade-guide/v0.2.2-rc.1/session-append-overloads/guide.zh.md
---


# 版本演进

> **Preview 状态**：对照上一预览 `v0.2.1-rc.3`（`1f81c047`）与目标 `v0.2.2-rc.5`（`9c2670d3`）。站点默认打开本预览，最后已发布版仍是 `v0.1.5-rc.2`。这里的差异经源码或官方迁移说明交叉核对，不等于全书已通过逐章核验。

## 先验收这五个集成点

| 领域 | 旧集成可能假设 | RC.5 要验收的变化 |
| --- | --- | --- |
| [Web 能力](/whitepaper/v0.2.2-rc.5/core-capabilities) | 换模型就一起换 Web 服务 | 模型路由、搜索和抓取分别核对；非 DeepSeek 路由的默认搜索优先项与 Base 的 HTTP 抓取不同 |
| [插件管理](/whitepaper/v0.2.2-rc.5/plugin-development) | 一个 `updatable` 值决定所有升级 | 按 `registry` / `git` 区分；校验目标包与版本，并显式读取恢复结果 |
| [轨迹检查器](/whitepaper/v0.2.2-rc.5/web-client) | 历史渲染结果等于历史原始 JSON | 只对选中的实时结果订阅原始值；已有渲染内容不等于原始值可恢复 |
| [Subagent](/whitepaper/v0.2.2-rc.5/subagent-delegation) | 服务能中断，模型就有中断 Tool | 内置组合默认关闭模型中断 Tool；服务的控制接口仍在 |
| [Session](/whitepaper/v0.2.2-rc.5/session-state) | 替身只处理单条事件 | `Session.append` 单条和批量重载分别验收 |

## 验收顺序

1. **先验出域**：用目标 profile 和合成数据分别检查模型、搜索、抓取，不凭模型名判断目的地。验证显式配置和未配置两种路径。
2. **再验升级失败**：用测试插件验证注册表版本枚举、固定 Git 来源更新、意外包被拒与独立恢复结果，不在生产 profile 试错。
3. **复核观测与编排**：实时与历史轨迹各开一次，验证非预期中断工具是否确实不暴露，并检查 Session 包装器两种返回形状。
4. **完成发布评审**：本预览继承 33 篇完整目录。除本表及对应章节明确补充的段落外，不宣布旧快照内容已重新核验；将剩余文章、图示和部署路径补齐后，再考虑将预览标为已发布。

## 可复核的官方入口

- [两端 Tag 对比](https://github.com/deepseek-ai/deepseek-harness/compare/dsh-v0.2.1-rc.3...dsh-v0.2.2-rc.5)
- [RC.1 发行说明](https://github.com/deepseek-ai/deepseek-harness/releases/tag/dsh-v0.2.2-rc.1) · [RC.5 发行说明](https://github.com/deepseek-ai/deepseek-harness/releases/tag/dsh-v0.2.2-rc.5)
- [默认选路与显式选择测试](https://github.com/deepseek-ai/deepseek-harness/blob/9c2670d3bce5275e0d1610272958121af87787bb/packages/web/web/tests/web.spec.ts) · [默认组合](https://github.com/deepseek-ai/deepseek-harness/blob/9c2670d3bce5275e0d1610272958121af87787bb/packages/bundle/base/cordis.patch.yml#L466-L510) · [搜索与抓取的凭据迁移](https://github.com/deepseek-ai/deepseek-harness/blob/9c2670d3bce5275e0d1610272958121af87787bb/docs/upgrade-guide/v0.2.2-rc.1/web-search-billing/guide.zh.md)
- [插件元信息变化](https://github.com/deepseek-ai/deepseek-harness/blob/9c2670d3bce5275e0d1610272958121af87787bb/docs/upgrade-guide/v0.2.2-rc.1/plugin-update-method/guide.zh.md) · [实时原始结果订阅](https://github.com/deepseek-ai/deepseek-harness/blob/9c2670d3bce5275e0d1610272958121af87787bb/packages/client/ui-trajectory/src/client/watch-tool-result.ts) · [Subagent 中断默认值](https://github.com/deepseek-ai/deepseek-harness/blob/9c2670d3bce5275e0d1610272958121af87787bb/docs/upgrade-guide/v0.2.2-rc.1/subagent-interrupt-default/guide.zh.md) · [Session.append 重载](https://github.com/deepseek-ai/deepseek-harness/blob/9c2670d3bce5275e0d1610272958121af87787bb/docs/upgrade-guide/v0.2.2-rc.1/session-append-overloads/guide.zh.md)
