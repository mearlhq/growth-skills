# Growth Skills

[简体中文](README.md) · [English](README.en.md) · [Mearl](https://github.com/mearlhq/mearl)

让 AI Agent 帮你跟踪产品发布后的社区反馈。Growth Skills 是 [Mearl](https://mearlhq.github.io/mearl/) 生态中的独立产品，每个平台一个 Skill，可以按需安装，也可以直接在终端运行。

> 看一下 V2EX「分享创造」最近这批帖子。按回复数列出前三篇，附上发布时间和原帖链接，告诉我这次比较了多少篇。

## 快速开始

先按 [Mearl 安装指南](https://mearlhq.github.io/mearl/installation.html) 连接浏览器。已有 Mearl 的用户可以直接安装 [V2EX Skill](skills/v2ex/SKILL.md)。

```bash
npx @mearl/setup plugin install mearlhq/growth-skills --skill v2ex --yes
mearl v2ex node create
```

安装后，在支持 Skills 的 Agent 中使用上面的提示词，或传入一篇帖子的链接查看回复数。

```bash
mearl v2ex topic 'https://www.v2ex.com/t/1'
```

## 已支持的平台

| 平台 | 操作 | 返回数据 |
| --- | --- | --- |
| [V2EX](skills/v2ex/SKILL.md) | `mearl v2ex topic <topic>` | 用帖子 ID 或链接查询标题、节点、发布时间、回复数和原帖链接 |
| V2EX | `mearl v2ex node <node>` | 用节点名查询一批公开主题，保留接口顺序 |

这两条命令都通过 Mearl 直接读取 [V2EX 公开接口](https://www.v2ex.com/p/7v9TEc53)，不携带 Cookie，无需登录 V2EX。结果为 JSON，方便继续筛选或存入自己的日报。接口可能有缓存，节点结果只代表当前返回的样本。当前版本仅支持读取。

## 接入更多平台

有想接入的发布渠道或统计需求？[提交一个场景](https://github.com/mearlhq/growth-skills/issues/new)，说明平台、要完成的操作和希望拿到的结果。请勿附带账号凭据或私有内容。

开发者可以参考[贡献指南](CONTRIBUTING.md)和 [V2EX 实现](skills/v2ex/scripts/main.mjs)。代码采用 [Apache-2.0](LICENSE) 许可证。
