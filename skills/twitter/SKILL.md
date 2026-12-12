---
name: twitter
description: Check public X or Twitter post statistics and verify an embeddable public link through Mearl. 查询 X 推文的点赞、回复、转发、引用、收藏和浏览量，核验公开嵌入链接。
---

# X (Twitter)

Pass the post ID as a string or use a full x.com or twitter.com status link. Only the numeric ID is used.

- `mearl twitter stats <post>` reads the focal post's embedded JSON from the public X page. It returns `id`, `url`, `likes`, `replies`, `reposts`, `quotes`, `bookmarks` and `views`. Missing counts are `null`, especially views on older posts. Avoid adding reposts and quotes into an assumed reach figure.
- `mearl twitter embed <post>` checks [X oEmbed](https://docs.x.com/x-for-websites/oembed-api). A matching response returns `embeddable`, the canonical link, post ID and author handle. This check says nothing about engagement.

The stats command depends on the public page format. If X removes the embedded data or requires login, report unavailable metrics. Never substitute statistics from a reply or quoted post.

## Connection

Read-only. Mearl sends requests without browser cookies or interactive navigation. Report access failures separately from zero engagement. Do not ask for credentials. If the plugin is missing, set `SKILL_DIR` to the directory containing this file and run `npx @mearl/setup plugin "$SKILL_DIR"` once. Use `mearl check` for connection problems.
