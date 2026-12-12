# Growth Skills

[简体中文](README.md) · [English](README.en.md) · [Mearl](https://github.com/mearlhq/mearl)

让 AI Agent 帮你跟踪产品发布后的社区反馈。Growth Skills 是 [Mearl](https://mearlhq.github.io/mearl/) 生态中的独立产品，每个平台一个 Skill，可以按需安装，也可以直接在终端运行。

> 看一下 V2EX「分享创造」最近这批帖子。按回复数列出前三篇，附上发布时间和原帖链接，告诉我这次比较了多少篇。

## 快速开始

先按 [Mearl 安装指南](https://mearlhq.github.io/mearl/installation.html) 连接浏览器。以下示例安装 V2EX 并查询「分享创造」节点。安装其他平台时，将 `--skill` 后的名称换成表中的 Skill 名。

```bash
npx @mearl/setup plugin install mearlhq/growth-skills --skill v2ex --yes
mearl v2ex node create
```

## 已支持的平台

| 平台 | Skill | 可查询的数据 |
| --- | --- | --- |
| [V2EX](skills/v2ex/SKILL.md) | `v2ex` | 单帖回复数、节点近期主题 |
| [LINUX DO](skills/linux-do/SKILL.md) | `linux-do` | 主题浏览量、点赞数、帖子总数，最新和热门主题 |
| [掘金](skills/juejin/SKILL.md) | `juejin` | 热榜与作者文章的阅读、点赞、评论和收藏 |
| [B 站](skills/bilibili/SKILL.md) | `bilibili` | 单条视频的播放、点赞、投币、收藏、分享、评论和弹幕 |
| [小红书](skills/xiaohongshu/SKILL.md) | `xiaohongshu` | 公开主页粉丝数、获赞与收藏总数，发现页和主页笔记的点赞数 |
| [X / Twitter](skills/twitter/SKILL.md) | `twitter` | 单帖浏览、点赞、回复、转发、引用和收藏，公开嵌入链接核验 |

点击平台名查看命令和数据范围，或运行 `mearl <skill> --help`。所有命令都通过 Mearl 发送只读 HTTP 请求，返回 JSON。只有小红书主页查询使用浏览器登录态。X 帖子统计和小红书数据来自网页内嵌数据，页面结构变化可能影响读取。

## 接入更多平台

有想接入的发布渠道或统计需求？[提交一个场景](https://github.com/mearlhq/growth-skills/issues/new)，说明平台、要完成的操作和希望拿到的结果。请勿附带账号凭据或私有内容。

欢迎阅读[贡献指南](CONTRIBUTING.md)。平台接入参考了 [PaneRelay Sites](https://github.com/F-loat/panerelay/tree/main/packages/sites) 和 [OpenCLI](https://github.com/jackwener/OpenCLI/tree/main/clis)。本项目采用 [Apache-2.0](LICENSE) 许可证。
