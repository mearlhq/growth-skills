# Growth Skills

[简体中文](README.md) · [English](README.en.md) · [Mearl](https://github.com/mearlhq/mearl)

Track community feedback after a product launch with your AI agent. Growth Skills is a standalone project in the [Mearl ecosystem](https://mearlhq.github.io/mearl/en.html). Install one Skill per platform and use it from an agent or a terminal.

> Look at the latest batch of posts in the V2EX Create node. Rank the top three by reply count, include the publication dates and original links, and tell me how many posts you compared.

## Quick start

Connect a browser using the [Mearl installation guide](https://mearlhq.github.io/mearl/en/installation.html). This example installs V2EX and checks its Create node. To install another platform, use its Skill name from the table after `--skill`.

```bash
npx @mearl/setup plugin install mearlhq/growth-skills --skill v2ex --yes
mearl v2ex node create
```

## Available Skills

| Platform | Skill | What you can check |
| --- | --- | --- |
| [V2EX](skills/v2ex/SKILL.md) | `v2ex` | Topic reply counts and recent topics in a node |
| [LINUX DO](skills/linux-do/SKILL.md) | `linux-do` | Topic views, likes and post totals, latest and hot feeds |
| [Juejin](skills/juejin/SKILL.md) | `juejin` | Views, likes, comments and favorites for trending articles or an author's posts |
| [Bilibili](skills/bilibili/SKILL.md) | `bilibili` | Video views, likes, coins, favorites, shares, comments and danmaku |
| [Xiaohongshu](skills/xiaohongshu/SKILL.md) | `xiaohongshu` | Public followers, combined likes and saves, and note likes on discovery and profile pages |
| [X / Twitter](skills/twitter/SKILL.md) | `twitter` | Post views, likes, replies, reposts, quotes, bookmarks and public embed availability |

Select a platform for command details and coverage, or run `mearl <skill> --help`. All commands use Mearl to send read-only HTTP requests and return JSON. Only Xiaohongshu profile lookups use the connected browser's signed-in session. X post statistics and Xiaohongshu data rely on embedded page data and may break when the page format changes.

## Add a platform

[Suggest a workflow](https://github.com/mearlhq/growth-skills/issues/new) with the platform, action and expected result. Leave out credentials and private content.

See the [contributing guide](CONTRIBUTING.md). We consulted [PaneRelay Sites](https://github.com/F-loat/panerelay/tree/main/packages/sites) and [OpenCLI](https://github.com/jackwener/OpenCLI/tree/main/clis) for platform integrations. Licensed under [Apache-2.0](LICENSE).
