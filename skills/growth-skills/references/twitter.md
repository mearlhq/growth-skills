# X (Twitter)

## Prepare a post

Use `mearl growth twitter-compose <text> [url]` to build a [Web Intent](https://docs.x.com/x-for-websites/web-intents/overview) locally. The optional URL can be a tagged campaign link. The returned `composerUrl` includes the draft in its query string. Keep it private and avoid secrets. Share the preview with the user for review. Generating the link does not open X, save a draft or publish anything. Check the posting account and final text in the editor before posting.

## Measure a published post

Pass the post ID as a string or use a full x.com or twitter.com status link. Only the numeric ID is used.

- `mearl growth twitter-stats <post>` reads the focal post's embedded JSON from the public X page. It returns `id`, `url`, `likes`, `replies`, `reposts`, `quotes`, `bookmarks` and `views`. Missing counts are `null`, especially views on older posts. Avoid adding reposts and quotes into an assumed reach figure.
- `mearl growth twitter-embed <post>` checks [X oEmbed](https://docs.x.com/x-for-websites/oembed-api). A matching response returns `embeddable`, the canonical link, post ID and author handle. This check says nothing about engagement.

The stats command depends on the public page format. If X removes the embedded data or requires login, report unavailable metrics. Never substitute statistics from a reply or quoted post.
