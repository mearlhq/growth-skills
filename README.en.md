<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://img.alicdn.com/imgextra/i2/O1CN01z4k0m0OT15E2R3g7_!!6000000005530-49-tps-1200-471.webp" />
  <img src="https://img.alicdn.com/imgextra/i4/O1CN01pjHNe4CCoCD2R3g7_!!6000000004853-49-tps-1200-471.webp" width="460" alt="Mearl Growth Skills" />
</picture>

<h1>Growth Skills</h1>

<p><strong>A Mearl Skill to promote products across developer communities and measure campaign conversions.</strong></p>

<p>
  <a href="https://github.com/mearlhq/mearl"><img src="https://img.shields.io/github/stars/mearlhq/mearl?style=social&label=Mearl" alt="Mearl GitHub Stars" /></a>
  <a href="https://github.com/mearlhq/growth-skills/actions/workflows/ci.yml"><img src="https://github.com/mearlhq/growth-skills/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/mearlhq/growth-skills?color=64748b" alt="Apache-2.0 License" /></a>
</p>

<p>
  <a href="README.md">简体中文</a> ·
  <b>English</b> ·
  <a href="https://github.com/mearlhq/mearl/blob/main/README.en.md">Mearl</a> ·
  <a href="https://mearlhq.github.io/mearl/en.html">Website</a>
</p>

</div>

[Growth Skills](skills/growth-skills/SKILL.md) is an AI agent Skill built on [Mearl](https://github.com/mearlhq/mearl):

- **End-to-end campaign workflow**: Tailor copy per audience, generate UTM tracking links, track engagement deltas over time, and compare channel conversion rates using your site analytics.
- **9 community platforms**: Reuse your browser session to upload media, preview drafts, check counters, and inspect moderation state — always leaving final publication to you.
- **Agent-first**: Install once and describe your campaign in natural language instead of memorizing per-platform subcommands.

## Quick start

### 1. Install

Connect a browser using the [Mearl installation guide](https://mearlhq.github.io/mearl/en/installation.html), then run:

```bash
npx @mearl/setup plugin install mearlhq/growth-skills --yes
```

### 2. Hand it to your agent

Ask **Claude Code, Codex, Antigravity, WorkBuddy**, or any Mearl-connected agent:

> "We’re launching a developer tool. Draft a Juejin article and an X post with separate trial links. Show me the previews first. Once I share the first week’s data, compare converted visits and conversion rates by channel."

- "Upload this demo video to the Bilibili and Xiaohongshu composers and pause so I can review the cover and copy before publishing."
- "Check recent engagement deltas across our V2EX, LINUX DO, and X posts and summarize channel conversions."

## Platforms

| Platform | Command | Operations | Use for |
| --- | --- | --- | --- |
| [V2EX](skills/growth-skills/references/v2ex.md) | `v2ex` | `topic` · `node` | Topic reply counts and recent topics in a node |
| [LINUX DO](skills/growth-skills/references/linux-do.md) | `linux-do` | `topic` · `feed` | Topic views, likes and post totals, latest and hot feeds |
| [Juejin](skills/growth-skills/references/juejin.md) | `juejin` | `hot` · `articles` · `options` · `account` · `preview` · `review` | Rankings, article metrics, categories, tags, account checks and draft review |
| [Bilibili](skills/growth-skills/references/bilibili.md) | `bilibili` | `video` · `upload` | Attach a video in the creator editor and read public video metrics |
| [Zhihu](skills/growth-skills/references/zhihu.md) | `zhihu` | `answer` · `comment` · `review` · `publish` · `article` | Inspect answers, articles and saved drafts; with explicit authorization, post a comment or publish a reviewed draft |
| [Xiaohongshu](skills/growth-skills/references/xiaohongshu.md) | `xiaohongshu` | `explore` · `profile` · `upload` · `status` | Attach a video, check creator review status and read discovery and profile metrics |
| [X / Twitter](skills/growth-skills/references/twitter.md) | `twitter` | `compose` · `stats` · `embed` · `upload` | Prepare copy, attach video or 1–4 images in the composer and check counters and embed availability |
| [Reddit](skills/growth-skills/references/reddit.md) | `reddit` | `post` · `submitted` · `subreddit` · `submit` · `comment` · `upload` | Inspect posts, subreddit rules/flairs and recent submissions; submit an approved post or reply via API, or attach an image in the composer or edit form |
| [SMZDM](skills/growth-skills/references/smzdm.md) | `smzdm` | `account` · `topics` · `review` · `upload` · `save` · `publish` | Check account, search topics, upload images, save and review long-article drafts, and submit an approved draft |

## Reference

<details>
<summary>Campaign links, engagement deltas & conversion report examples</summary>

1. **Prepare the campaign**: Use `campaign link` to generate distinct UTM links per channel.
2. **Track engagement**: Capture the same post at two points in time and run `campaign delta`.
3. **Measure conversions**: Pass visits and converted visits per channel to `campaign report` (platform likes never count as conversions).

```bash
mearl growth --help
mearl growth campaign link https://example.org/try juejin spring-launch community tutorial
mearl growth --payload '{"command":"campaign","input":{"operation":"report","campaign":"spring-launch","channels":[{"source":"juejin","visits":250,"conversions":10},{"source":"twitter","visits":100,"conversions":7}]}}'
```

See the [campaign guide](skills/growth-skills/references/campaign.md).

</details>

<details>
<summary>Upload notes & platform caveats</summary>

- **Video uploads**: Requires Mearl extension ≥ 3.7.4. Relays one local MP4 to the verified account's editor without requiring file URL access; confirm the upload, copy, cover, and disclosure before submitting.
- **Experimental Juejin writes**: `juejin draft` and `juejin publish` have only been tested with local simulations; use `juejin preview` for local previews (see the [Juejin workflow](skills/growth-skills/references/juejin.md)).
- **Embedded page data**: Juejin author operations and Xiaohongshu profile lookups reuse your browser session; X post counters and Xiaohongshu metrics rely on embedded page data and may break if page markup changes.

</details>

## Add a platform

[Suggest a workflow](https://github.com/mearlhq/growth-skills/issues/new) with the platform, action and expected result (leave out credentials and private content).

See the [contributing guide](CONTRIBUTING.md). We consulted [PaneRelay Sites](https://github.com/F-loat/panerelay/tree/main/packages/sites) and [OpenCLI](https://github.com/jackwener/OpenCLI/tree/main/clis) for platform integrations. Licensed under [Apache-2.0](LICENSE).
