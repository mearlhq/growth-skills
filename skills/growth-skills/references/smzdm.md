# SMZDM (什么值得买)

All SMZDM operations reuse the connected browser's `smzdm.com` session through Mearl `send_request`.

## Authenticated reads

Check the signed-in account, search topics, or inspect an existing draft before any write:

```bash
mearl growth smzdm account
mearl growth smzdm topics 开源 abc12345
mearl growth smzdm review abc12345
```

- `account` reads `https://zhiyou.smzdm.com/user/info/jsonp_get_current` and returns `{ account, nickname }`.
- `topics <keyword> [articleId]` searches long-article topics via `POST /api/editor/topics/search` (`editor_from=long_article`).
- `review <articleId>` accepts a draft ID or `https://post.smzdm.com/edit/<articleId>` URL, reads `POST /api/draft/<articleId>`, and returns the current title, HTML body, word count, cover metadata, topics, submission status, and a SHA-256 `revision`.

## Private writes (image upload and draft save)

Upload an external image URL or a local image file to SMZDM's CDN for a draft:

```bash
mearl growth --payload '{"command":"smzdm","input":{"operation":"upload","articleId":"abc12345","imageUrl":"https://example.org/cover.jpg"}}'
mearl growth --payload '{"command":"smzdm","input":{"operation":"upload","articleId":"abc12345","filePath":"/absolute/path/to/cover.jpg"}}'
```

Save a private draft (omitting `articleId` allocates a new draft via `GET /ajax_create_caogao`):

```bash
mearl growth --payload '{"command":"smzdm","input":{"operation":"save","account":"1234567890","articleId":"abc12345","title":"标题不超过30字","html":"<p>正文内容</p>","coverUrl":"https://am.zdmimg.com/...","topics":[{"topicId":"659075","title":"开源软件"}]}}'
```

- Title length is strictly limited to 30 characters.
- `save` verifies the signed-in account, fetches a fresh `_csrf_token`, submits with `submit_type=manul_save`, and reads back the saved draft with a fresh `revision`.

## Public submission

Submit one reviewed draft only with explicit user authorization:

```bash
mearl growth --payload '{"command":"smzdm","input":{"operation":"publish","account":"1234567890","articleId":"abc12345","revision":"<sha256-from-review-or-save>"}}'
```

- `publish` verifies the signed-in account, checks the draft has not already been submitted, checks `revision` matches, requires a non-empty title (1–30 characters), body, and cover image, and submits with `submit_type=submit`.
- SMZDM reviews submitted long articles before public listing; check the creator dashboard (`https://zhiyou.smzdm.com/user/article/`) before retrying any uncertain outcome.
