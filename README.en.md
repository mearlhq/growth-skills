# Growth Skills

[![Mearl GitHub Stars](https://img.shields.io/github/stars/mearlhq/mearl?style=social&label=Mearl)](https://github.com/mearlhq/mearl)
[![CI](https://github.com/mearlhq/growth-skills/actions/workflows/ci.yml/badge.svg)](https://github.com/mearlhq/growth-skills/actions/workflows/ci.yml)
[![License](https://img.shields.io/github/license/mearlhq/growth-skills?color=64748b)](LICENSE)

[简体中文](README.md) · [English](README.en.md) · [Mearl](https://github.com/mearlhq/mearl/blob/main/README.en.md) · [Website](https://mearlhq.github.io/mearl/en.html)

[Growth Skills](skills/growth-skills/SKILL.md) is one [Mearl](https://mearlhq.github.io/mearl/en.html) Skill to **promote products and measure campaign results**. Prepare content and tracking links for each audience, track changes in engagement and use site analytics to see which channels brought visits and conversions.

> We’re launching a developer tool. Draft a Juejin article and an X post with separate trial links. Show me the previews first. Once I share the first week’s data, compare converted visits and conversion rates by channel.

## Quick start

Connect a browser using the [Mearl installation guide](https://mearlhq.github.io/mearl/en/installation.html). One installation covers every platform in your agent and terminal.

```bash
npx @mearl/setup plugin install mearlhq/growth-skills --yes
mearl growth --help
```

## From promotion to analysis

1. **Prepare the campaign.** Tailor the message to each audience and use `campaign-link` to generate distinct UTM links.
2. **Track engagement.** Capture the same post at two points in time and use `campaign-delta` to compare views, replies and other available counters.
3. **Measure conversions.** Supply visits and converted visits for each channel over the same period. `campaign-report` compares conversion volume and rates using your analytics. Platform likes do not count as conversions.

```bash
mearl growth campaign-link https://example.org/try juejin spring-launch community tutorial
mearl growth --payload '{"command":"campaign-report","input":{"campaign":"spring-launch","channels":[{"source":"juejin","visits":250,"conversions":10},{"source":"twitter","visits":100,"conversions":7}]}}'
```

In this example Juejin brings more converted visits (10), while X has the higher conversion rate (7% versus 4%). The combined rate is 17 / 350, or 4.86%. See the [campaign guide](skills/growth-skills/references/campaign.md).

## Platforms

| Platform | Subcommands | Use for |
| --- | --- | --- |
| [V2EX](skills/growth-skills/references/v2ex.md) | `v2ex-topic` · `v2ex-node` | Topic reply counts and recent topics in a node |
| [LINUX DO](skills/growth-skills/references/linux-do.md) | `linux-do-topic` · `linux-do-feed` | Topic views, likes and post totals, latest and hot feeds |
| [Juejin](skills/growth-skills/references/juejin.md) | `juejin-hot` · `juejin-articles` · `juejin-options` · `juejin-account` · `juejin-preview` · `juejin-review` | Rankings, article metrics, categories, tags, account checks and draft review |
| [Bilibili](skills/growth-skills/references/bilibili.md) | `bilibili-video` · `bilibili-upload` | Attach a video in the creator editor and read public video metrics |
| [Zhihu](skills/growth-skills/references/zhihu.md) | `zhihu-answer` · `zhihu-comment` · `zhihu-review` · `zhihu-publish` · `zhihu-article` | Inspect answers, articles and saved drafts. With explicit authorization, post a comment or publish a reviewed draft |
| [Xiaohongshu](skills/growth-skills/references/xiaohongshu.md) | `xiaohongshu-explore` · `xiaohongshu-profile` · `xiaohongshu-upload` · `xiaohongshu-status` | Attach a video, check creator review status and read discovery and profile metrics |
| [X / Twitter](skills/growth-skills/references/twitter.md) | `twitter-compose` · `twitter-stats` · `twitter-embed` · `twitter-upload` | Prepare copy, attach video or 1–4 images in the composer and check counters and embed availability |
| [Reddit](skills/growth-skills/references/reddit.md) | `reddit-post` · `reddit-submitted` · `reddit-upload` | Inspect post metrics, image counts and removal state, list recent submissions and attach an image in the composer or edit form |

Use Mearl extension 3.7.4 or later for video uploads. Mearl relays one local MP4 to the verified account’s editor without requiring file URL access. Confirm the upload, copy, cover and disclosure before a separate authorized submission.

**Experimental Juejin writes.** `juejin-draft` creates an account draft. `juejin-publish` submits a reviewed draft for public release. Both have only been tested with local simulations. Use `juejin-preview` for a local preview. See the [draft and publication workflow](skills/growth-skills/references/juejin.md).

Juejin author operations and Xiaohongshu profile lookups use the connected browser's session. X post statistics and Xiaohongshu data rely on embedded page data and may break when the page format changes.

## Add a platform

[Suggest a workflow](https://github.com/mearlhq/growth-skills/issues/new) with the platform, action and expected result. Leave out credentials and private content.

See the [contributing guide](CONTRIBUTING.md). We consulted [PaneRelay Sites](https://github.com/F-loat/panerelay/tree/main/packages/sites) and [OpenCLI](https://github.com/jackwener/OpenCLI/tree/main/clis) for platform integrations. Licensed under [Apache-2.0](LICENSE).
