# DSH v0.2.2-rc.5 预览核对记录

本次提交是独立预览，默认入口打开 RC.5，最后一个已发布版本仍是 `v0.1.5-rc.2`。上一预览 `v0.2.1-rc.3` 保留。未合并前，新版短链接是部署后的验证目标，不是现有线上入口。

| 基线 | Tag | 解析后的 commit |
| --- | --- | --- |
| 上一白皮书预览 | `dsh-v0.2.1-rc.3` | `1f81c047fc48fa190a683e469daa699857e9afe8` |
| 目标预览 | `dsh-v0.2.2-rc.5` | `9c2670d3bce5275e0d1610272958121af87787bb` |

先用 Git 对比两端文件树，再按 Web、插件管理、轨迹、Session、Subagent 的入口和测试核实行为。版本演进页和对应章节给出固定 commit 的就近证据；并非按 Release Notes 整理功能清单。没有执行上游真实模型、插件安装或网络 E2E，不把发现的源码行为当作实际部署的验收结果。

| 核对面 | 目标源码范围 | 可执行验收建议 |
| --- | --- | --- |
| Web 选路与凭据 | `packages/web/{web,tool-web,web-deepseek-api}`、`packages/bundle/base/cordis.patch.yml` | 分别测默认搜索、显式覆盖、抓取和账号凭据回退；限制外发时测试实际 profile |
| 插件更新与失败恢复 | `packages/boot/plugin-manager/src/{types,index,operations}.ts` | 分别测试 npm 来源和固定 Git 来源；模拟错包和恢复失败，分别断言两个结果 |
| 原始 Tool Result | `packages/client/ui-trajectory/src/client/watch-tool-result.ts`、轨迹测试 | 比较实时和历史结果；切换记录或断线后不显示上一条实时值 |
| 追加与编排 | `packages/core/session/src/index.ts`、`packages/core/session/tests/append.spec.ts`、`packages/subagent/tool-subagent-control`、官方升级指南 | 单条和批量追加分别通过；以新 Session 检查 preset 的可见工具 |

迁移保留 33 篇目录与 7 个架构图。图的 Mermaid 源和上一预览一致；不宣称已全部在 RC.5 上逐章验证。其余迁移正文继续保持 `draft`，已修正当前版本不存在的 frontmatter 来源路径，并对遗留 Invariant 插件说明作了更正。RC、正式版本继续纳入，alpha 不纳入。

## 合并、部署后的检查

1. 确认 `https://whitepaper.dsh-plugin.market/v0.2.2-rc.5/evolution` 返回 200，页面显示 RC.5 版本和升级内容；从已发布页的提示亦能打开对应 RC.5 章节。
2. 确认 `/` 和 `/latest/overview` 跳到 `/v0.2.2-rc.5/overview`，明确显示预览；显式地址 `/v0.1.5-rc.2/overview` 仍可打开；RC.3 仍可打开，旧预览不显示「最新上游版」。
3. 确认线上 sitemap 不纳入 RC.5；等逐章复核和发布评审完成，再单独决定是否将预览转为已发布版本。
