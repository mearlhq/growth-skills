# Growth Skills

[简体中文](README.md) · [English](README.en.md) · [Mearl](https://github.com/mearlhq/mearl)

[Growth Skills](skills/growth-skills/SKILL.md) 是 [Mearl](https://mearlhq.github.io/mearl/) 生态中的产品推广 Skill。安装一次，AI Agent 和终端就能查询所有支持平台的社区反馈。

> 看看 V2EX「分享创造」和掘金热榜最近有什么开发者工具。分别列出讨论最活跃的三篇，附上回复或评论数和原文链接。

## 快速开始

按 [Mearl 安装指南](https://mearlhq.github.io/mearl/installation.html) 连接浏览器，然后安装 Growth Skills。

```bash
npx @mearl/setup plugin install mearlhq/growth-skills --yes
```

在支持 Skills 的 Agent 中使用上面的提示词，或在终端运行以下命令。

```bash
mearl growth v2ex-node create
mearl growth juejin-hot
```

## 已支持的平台

| 平台 | 子命令 | 可查询的数据 |
| --- | --- | --- |
| [V2EX](skills/growth-skills/references/v2ex.md) | `v2ex-topic` · `v2ex-node` | 单帖回复数、节点近期主题 |
| [LINUX DO](skills/growth-skills/references/linux-do.md) | `linux-do-topic` · `linux-do-feed` | 主题浏览量、点赞数、帖子总数，最新和热门主题 |
| [掘金](skills/growth-skills/references/juejin.md) | `juejin-hot` · `juejin-articles` | 热榜与作者文章的阅读、点赞、评论和收藏 |
| [B 站](skills/growth-skills/references/bilibili.md) | `bilibili-video` | 单条视频的播放、点赞、投币、收藏、分享、评论和弹幕 |
| [小红书](skills/growth-skills/references/xiaohongshu.md) | `xiaohongshu-explore` · `xiaohongshu-profile` | 公开主页粉丝数、获赞与收藏总数，发现页和主页笔记的点赞数 |
| [X / Twitter](skills/growth-skills/references/twitter.md) | `twitter-stats` · `twitter-embed` | 单帖浏览、点赞、回复、转发、引用和收藏，公开嵌入链接核验 |

点击平台名查看命令和数据范围，或运行 `mearl growth --help`。所有命令都通过 Mearl 发送只读 HTTP 请求，返回 JSON。只有小红书主页查询使用浏览器登录态。X 帖子统计和小红书数据来自网页内嵌数据，页面结构变化可能影响读取。

## 接入更多平台

有想接入的发布渠道或统计需求？[提交一个场景](https://github.com/mearlhq/growth-skills/issues/new)，说明平台、要完成的操作和希望拿到的结果。请勿附带账号凭据或私有内容。

欢迎阅读[贡献指南](CONTRIBUTING.md)。平台接入参考了 [PaneRelay Sites](https://github.com/F-loat/panerelay/tree/main/packages/sites) 和 [OpenCLI](https://github.com/jackwener/OpenCLI/tree/main/clis)。本项目采用 [Apache-2.0](LICENSE) 许可证。
