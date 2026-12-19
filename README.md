# Growth Skills

[![Mearl GitHub Stars](https://img.shields.io/github/stars/mearlhq/mearl?style=social&label=Mearl)](https://github.com/mearlhq/mearl)
[![CI](https://github.com/mearlhq/growth-skills/actions/workflows/ci.yml/badge.svg)](https://github.com/mearlhq/growth-skills/actions/workflows/ci.yml)
[![License](https://img.shields.io/github/license/mearlhq/growth-skills?color=64748b)](LICENSE)

[简体中文](README.md) · [English](README.en.md) · [Mearl 主仓](https://github.com/mearlhq/mearl) · [产品官网](https://mearlhq.github.io/mearl/)

[Growth Skills](skills/growth-skills/SKILL.md) 是一个基于 [Mearl](https://mearlhq.github.io/mearl/) 的 AI Agent Skill，帮助你**推广产品、分析推广效果**。一次安装即可为不同渠道准备内容和推广链接，跟踪发布后的互动变化，再结合站点数据判断哪些渠道带来了访问和转化。

> 我们要推广一款开发者工具。请分别为掘金和 X 写一版文案，生成能区分来源的试用链接，先给我预览。等我提供上线后一周的数据，再比较两个渠道有多少次访问带来了试用申请，转化率各是多少。

## 快速开始

按 [Mearl 安装指南](https://mearlhq.github.io/mearl/installation.html) 连接浏览器，安装后即可在 Agent 或终端使用全部平台。

```bash
npx @mearl/setup plugin install mearlhq/growth-skills --yes
mearl growth --help
```

## 从推广到复盘

1. **准备推广。** 根据受众和使用场景拟定内容，用 `campaign-link` 为每个渠道生成带 UTM 参数的链接。
2. **跟踪反馈。** 发布后保存同一篇内容在两个时间点的统计，用 `campaign-delta` 查看新增浏览、评论和其他可比较指标。
3. **分析转化。** 将同一时间段内各渠道的访问次数和发生转化的访问次数交给 `campaign-report`，比较转化量和转化率。访问和转化数据由你提供，工具不会把点赞算成转化。

```bash
mearl growth campaign-link https://example.org/try juejin spring-launch community tutorial
mearl growth --payload '{"command":"campaign-report","input":{"campaign":"spring-launch","channels":[{"source":"juejin","visits":250,"conversions":10},{"source":"twitter","visits":100,"conversions":7}]}}'
```

在这组示例数据中，掘金带来的转化访问更多（10 次），X 的转化率更高（7% 对 4%）。总转化率按 17 / 350 计算，约为 4.86%。详见[推广与分析指南](skills/growth-skills/references/campaign.md)。

## 平台能力

| 平台 | 子命令 | 用途 |
| --- | --- | --- |
| [V2EX](skills/growth-skills/references/v2ex.md) | `v2ex-topic` · `v2ex-node` | 单帖回复数、节点近期主题 |
| [LINUX DO](skills/growth-skills/references/linux-do.md) | `linux-do-topic` · `linux-do-feed` | 主题浏览量、点赞数、帖子总数，最新和热门主题 |
| [掘金](skills/growth-skills/references/juejin.md) | `juejin-hot` · `juejin-articles` · `juejin-options` · `juejin-account` · `juejin-preview` · `juejin-review` | 热榜、作者文章表现、分类标签、账号核对、草稿预览和回读 |
| [B 站](skills/growth-skills/references/bilibili.md) | `bilibili-video` · `bilibili-upload` | 将视频传入投稿页，查询公开稿件表现 |
| [知乎](skills/growth-skills/references/zhihu.md) | `zhihu-answer` · `zhihu-comment` · `zhihu-review` · `zhihu-publish` · `zhihu-article` | 查看回答和文章数据、核对草稿，明确授权后发表评论或发布已审阅的文章 |
| [小红书](skills/growth-skills/references/xiaohongshu.md) | `xiaohongshu-explore` · `xiaohongshu-profile` · `xiaohongshu-upload` · `xiaohongshu-status` | 将视频传入发布页，核对笔记审核状态，查看发现页和主页数据 |
| [X / Twitter](skills/growth-skills/references/twitter.md) | `twitter-compose` · `twitter-stats` · `twitter-embed` · `twitter-upload` | 预填文案，将视频或 1–4 张图片传入发帖页，查询互动和嵌入状态 |
| [Reddit](skills/growth-skills/references/reddit.md) | `reddit-post` · `reddit-submitted` · `reddit-upload` | 查询帖子数据、配图数与风控状态，查看近期发帖记录，向发帖/编辑页传入图片 |

上传视频请使用 3.7.4 或更高版本的 Mearl 扩展。Mearl 将本机的一个 MP4 文件中转到已核对账号的编辑页，无需开启「允许访问文件网址」。请确认上传完成、文案、封面和内容声明后再单独发布。

**掘金写入处于实验阶段。** `juejin-draft` 会创建账号内的草稿，`juejin-publish` 会提交已核对的草稿供公开发布。两条命令都只做过本地模拟测试，尚未实际写入验证。仅预览时请使用 `juejin-preview`。详见[草稿与发布流程](skills/growth-skills/references/juejin.md)。

掘金账号操作和小红书主页查询复用浏览器登录态。X 帖子统计和小红书数据来自网页内嵌数据，页面结构变化可能影响读取。

## 接入更多平台

有想接入的发布渠道或统计需求？[提交一个场景](https://github.com/mearlhq/growth-skills/issues/new)，说明平台、要完成的操作和希望拿到的结果。请勿附带账号凭据或私有内容。

欢迎阅读[贡献指南](CONTRIBUTING.md)。平台接入参考了 [PaneRelay Sites](https://github.com/F-loat/panerelay/tree/main/packages/sites) 和 [OpenCLI](https://github.com/jackwener/OpenCLI/tree/main/clis)。本项目采用 [Apache-2.0](LICENSE) 许可证。
