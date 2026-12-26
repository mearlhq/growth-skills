<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://img.alicdn.com/imgextra/i2/O1CN01z4k0m0OT15E2R3g7_!!6000000005530-49-tps-1200-471.webp" />
  <img src="https://img.alicdn.com/imgextra/i4/O1CN01pjHNe4CCoCD2R3g7_!!6000000004853-49-tps-1200-471.webp" width="460" alt="Mearl Growth Skills" />
</picture>

<h1>Growth Skills</h1>

<p><strong>基于 Mearl 的产品推广与效果复盘 Skill，覆盖内容准备、多平台分发辅助与渠道转化分析。</strong></p>

<p>
  <a href="https://github.com/mearlhq/mearl"><img src="https://img.shields.io/github/stars/mearlhq/mearl?style=social&label=Mearl" alt="Mearl GitHub Stars" /></a>
  <a href="https://github.com/mearlhq/growth-skills/actions/workflows/ci.yml"><img src="https://github.com/mearlhq/growth-skills/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/mearlhq/growth-skills?color=64748b" alt="Apache-2.0 License" /></a>
</p>

<p>
  <b>简体中文</b> ·
  <a href="README.en.md">English</a> ·
  <a href="https://github.com/mearlhq/mearl">Mearl 主仓</a> ·
  <a href="https://mearlhq.github.io/mearl/">产品官网</a>
</p>

</div>

[Growth Skills](skills/growth-skills/SKILL.md) 是一个基于 [Mearl](https://github.com/mearlhq/mearl) 的 AI Agent Skill：

- **从内容到复盘一条链路**：按渠道准备文案并生成带 UTM 参数的来源链接，跟踪发布后的互动变化，再结合站点数据核算各渠道转化率。
- **9 个主流社区平台辅助**：复用当前浏览器登录态完成媒体上传、草稿预览、指标回读与风控核对，确认后再由你决定发布。
- **一次安装即可在 Agent 中自然调用**：无需记忆各平台命令参数，直接说明要推的产品与目标渠道即可。

## 快速开始

### 1. 安装

按 [Mearl 安装指南](https://mearlhq.github.io/mearl/installation.html) 连接浏览器后，运行：

```bash
npx @mearl/setup plugin install mearlhq/growth-skills --yes
```

### 2. 交给你的 Agent

在 **Claude Code、Codex、Antigravity、WorkBuddy** 等 Agent 中直接提问：

> 「我们要推广一款开发者工具。请分别为掘金和 X 写一版文案，生成能区分来源的试用链接，先给我预览。等我提供上线后一周的数据，再比较两个渠道有多少次访问带来了试用申请，转化率各是多少。」

- 「帮我把这条演示视频传到 B 站和小红书发布页，先不要点发布，等我核对封面和文案。」
- 「拉一下我们最近在 V2EX、LINUX DO 和 X 上的帖子互动变化，生成一份渠道转化复盘。」

## 平台能力

| 平台 | 命令 | 操作（`<operation>`） | 用途 |
| --- | --- | --- | --- |
| [V2EX](skills/growth-skills/references/v2ex.md) | `v2ex` | `topic` · `node` | 单帖回复数、节点近期主题 |
| [LINUX DO](skills/growth-skills/references/linux-do.md) | `linux-do` | `topic` · `feed` | 主题浏览量、点赞数、帖子总数，最新和热门主题 |
| [掘金](skills/growth-skills/references/juejin.md) | `juejin` | `hot` · `articles` · `options` · `account` · `preview` · `review` | 热榜、作者文章表现、分类标签、账号核对、草稿预览和回读 |
| [B 站](skills/growth-skills/references/bilibili.md) | `bilibili` | `video` · `upload` | 将视频传入投稿页，查询公开稿件表现 |
| [知乎](skills/growth-skills/references/zhihu.md) | `zhihu` | `answer` · `comment` · `review` · `publish` · `article` | 查看回答和文章数据、核对草稿，明确授权后发表评论或发布已审阅的文章 |
| [小红书](skills/growth-skills/references/xiaohongshu.md) | `xiaohongshu` | `explore` · `profile` · `upload` · `status` | 将视频传入发布页，核对笔记审核状态，查看发现页和主页数据 |
| [X / Twitter](skills/growth-skills/references/twitter.md) | `twitter` | `compose` · `stats` · `embed` · `upload` | 预填文案，将视频或 1–4 张图片传入发帖页，查询互动和嵌入状态 |
| [Reddit](skills/growth-skills/references/reddit.md) | `reddit` | `post` · `submitted` · `subreddit` · `submit` · `comment` · `upload` | 查询帖子数据与风控状态、版规与 Flair、近期发帖记录，明确授权后通过接口发帖或回复，或向发帖/编辑页传入图片 |
| [什么值得买](skills/growth-skills/references/smzdm.md) | `smzdm` | `account` · `topics` · `review` · `upload` · `save` · `publish` | 核对账号、搜索话题、转存插图、保存与回读长文草稿，明确授权后提交投稿 |

## 进阶说明

<details>
<summary>推广链接、互动增量与转化复盘示例</summary>

1. **准备推广**：用 `campaign link` 为每个渠道生成带 UTM 参数的链接。
2. **跟踪反馈**：保存同一篇内容在两个时间点的统计，用 `campaign delta` 查看新增浏览、评论等指标变化。
3. **分析转化**：将同一时间段内各渠道的访问次数和转化次数交给 `campaign report`（不会把点赞算成转化）。

```bash
mearl growth --help
mearl growth campaign link https://example.org/try juejin spring-launch community tutorial
mearl growth --payload '{"command":"campaign","input":{"operation":"report","campaign":"spring-launch","channels":[{"source":"juejin","visits":250,"conversions":10},{"source":"twitter","visits":100,"conversions":7}]}}'
```

详见[推广与分析指南](skills/growth-skills/references/campaign.md)。

</details>

<details>
<summary>上传说明与平台限制</summary>

- **视频上传**：需要 Mearl 扩展 ≥ 3.7.4，可将本机单个 MP4 文件中转到已核对账号的编辑页，无需开启「允许访问文件网址」；请确认上传完成、文案、封面和声明后再单独发布。
- **掘金写入处于实验阶段**：`juejin draft` 与 `juejin publish` 仅做过本地模拟测试，尚未实际写入验证，仅预览时请使用 `juejin preview`（详见[掘金流程](skills/growth-skills/references/juejin.md)）。
- **页面结构依赖**：掘金账号操作和小红书主页查询复用浏览器登录态；X 帖子统计和小红书数据来自网页内嵌数据，页面结构变化可能影响读取。

</details>

## 接入更多平台

有想接入的发布渠道或统计需求？[提交一个场景](https://github.com/mearlhq/growth-skills/issues/new)，说明平台、要完成的操作和希望拿到的结果（请勿附带账号凭据或私有内容）。

欢迎阅读[贡献指南](CONTRIBUTING.md)。平台接入参考了 [PaneRelay Sites](https://github.com/F-loat/panerelay/tree/main/packages/sites) 和 [OpenCLI](https://github.com/jackwener/OpenCLI/tree/main/clis)。本项目采用 [Apache-2.0](LICENSE) 许可证。
