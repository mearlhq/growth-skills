# X (Twitter)

## Prepare a post

Use `mearl growth twitter compose <text> [url]` to build a [Web Intent](https://docs.x.com/x-for-websites/web-intents/overview) locally. The optional URL can be a tagged campaign link. The returned `composerUrl` includes the draft in its query string. Keep it private and avoid secrets. Share the preview with the user for review. Generating the link does not open X, save a draft or publish anything. Check the posting account and final text in the editor before posting.

## Measure a published post

Pass the post ID as a string or use a full x.com or twitter.com status link. Only the numeric ID is used.

- `mearl growth twitter stats <post>` reads the focal post's embedded JSON from the public X page. It returns `id`, `url`, `likes`, `replies`, `reposts`, `quotes`, `bookmarks` and `views`. Missing counts are `null`, especially views on older posts. Avoid adding reposts and quotes into an assumed reach figure.
- `mearl growth twitter embed <post>` checks [X oEmbed](https://docs.x.com/x-for-websites/oembed-api). A matching response returns `embeddable`, the canonical link, post ID and author handle. This check says nothing about engagement.

The stats command depends on the public page format. If X removes the embedded data or requires login, report unavailable metrics. Never substitute statistics from a reply or quoted post.

## Attach media without publishing

Use `mearl growth twitter upload` with a JSON payload in the same Mearl session as the inspected editor. This is a private upload. Select only files the user has authorized for this account. Supports one local `.mp4` video (`filePath`) or 1–4 local images (`filePath` or `filePaths`, `.jpg`/`.jpeg`/`.png`/`.webp`/`.gif`).

```bash
mearl growth --payload '{"command":"twitter","input":{"operation":"upload","tabId":123,"account":"@example","filePath":"/absolute/path/demo.mp4"}}'
mearl growth --payload '{"command":"twitter","input":{"operation":"upload","tabId":123,"account":"@example","filePaths":["/absolute/path/cover.jpg"]}}'
```

A `file-selected` result means the browser accepted the file selection. Check the live editor for progress or errors before retrying. The command never clicks Publish.

- **Aspect ratio tip:** On X, a single image displays at **16:9** uncropped, whereas 2 images side-by-side are each cropped to **7:8**. For 16:9 diagrams or screenshots, prefer 1 image per post (or split a second diagram into a thread reply) instead of placing two 16:9 images in one post.

Use the [regular X composer](https://x.com/compose/post) and an exact @handle. Copy the text and destination from the local preview. Set any required content disclosures first. The intent composer can drop the attachment when changing disclosure settings, so media selection is restricted to the regular composer.

Use Mearl extension 3.7.4 or later. Pass absolute paths on the machine running the command. Mearl relays the files to the browser without requiring file URL access.

Wait for media to finish processing. Check the account, text, link, attachment and disclosure together before publishing. Confirm the resulting post on the author's timeline before checking statistics.
