# Growth Skills

[简体中文](README.md) · [English](README.en.md) · [Mearl](https://github.com/mearlhq/mearl)

[Growth Skills](skills/growth-skills/SKILL.md) is a [Mearl](https://mearlhq.github.io/mearl/en.html) Skill for tracking community feedback after a product launch. One installation gives your AI agent and terminal access to all supported platforms.

> Find developer tools in the V2EX Create node and Juejin's hot list. For each community, show the three most discussed posts with their reply or comment counts and original links.

## Quick start

Connect a browser using the [Mearl installation guide](https://mearlhq.github.io/mearl/en/installation.html), then install Growth Skills.

```bash
npx @mearl/setup plugin install mearlhq/growth-skills --yes
```

Use the prompt above in a compatible agent or run these commands in a terminal.

```bash
mearl growth v2ex-node create
mearl growth juejin-hot
```

## Supported platforms

| Platform | Subcommands | What you can check |
| --- | --- | --- |
| [V2EX](skills/growth-skills/references/v2ex.md) | `v2ex-topic` · `v2ex-node` | Topic reply counts and recent topics in a node |
| [LINUX DO](skills/growth-skills/references/linux-do.md) | `linux-do-topic` · `linux-do-feed` | Topic views, likes and post totals, latest and hot feeds |
| [Juejin](skills/growth-skills/references/juejin.md) | `juejin-hot` · `juejin-articles` | Views, likes, comments and favorites for trending articles or an author's posts |
| [Bilibili](skills/growth-skills/references/bilibili.md) | `bilibili-video` | Video views, likes, coins, favorites, shares, comments and danmaku |
| [Xiaohongshu](skills/growth-skills/references/xiaohongshu.md) | `xiaohongshu-explore` · `xiaohongshu-profile` | Public followers, combined likes and saves, and note likes on discovery and profile pages |
| [X / Twitter](skills/growth-skills/references/twitter.md) | `twitter-stats` · `twitter-embed` | Post views, likes, replies, reposts, quotes, bookmarks and public embed availability |

Select a platform for command details and coverage, or run `mearl growth --help`. All commands use Mearl to send read-only HTTP requests and return JSON. Only Xiaohongshu profile lookups use the connected browser's signed-in session. X post statistics and Xiaohongshu data rely on embedded page data and may break when the page format changes.

## Add a platform

[Suggest a workflow](https://github.com/mearlhq/growth-skills/issues/new) with the platform, action and expected result. Leave out credentials and private content.

See the [contributing guide](CONTRIBUTING.md). We consulted [PaneRelay Sites](https://github.com/F-loat/panerelay/tree/main/packages/sites) and [OpenCLI](https://github.com/jackwener/OpenCLI/tree/main/clis) for platform integrations. Licensed under [Apache-2.0](LICENSE).
