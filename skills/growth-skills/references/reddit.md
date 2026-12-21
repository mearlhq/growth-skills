# Reddit

Use the signed-in desktop browser session for Reddit API calls and image staging. Reddit frequently serves an HTML challenge to unauthenticated clients.

## Inspect a post, subreddit or recent submissions

Pass a post ID (`1ynq88k` or `t3_1ynq88k`) or a full `reddit.com` post link.

- `mearl growth reddit post <post>` returns `id`, `subreddit`, `url`, `title`, `author`, `flair`, `score`, `upvoteRatio`, `comments`, `isSelf`, `imageCount` and `removedByCategory`. A non-null `removedByCategory` indicates moderator or AutoMod removal.
- `mearl growth reddit submitted <user> [limit]` lists up to 25 recent submissions for a username (or `u/<name>` / profile URL), including `removedByCategory` and `url`. Use this to confirm a post permalink when Reddit redirects to the subreddit feed after submission.
- `mearl growth reddit subreddit <subreddit>` reads the target subreddit's rules (`/about/rules.json`) and available post flairs (`/api/link_flair_v2.json`). Always check rules and obtain the required `flairId` before submitting.

## Submit a post via API (public write)

Only call `mearl growth reddit submit` after the user explicitly approves the target subreddit, account, title, body/link and flair. It verifies the signed-in account and session `modhash` via `/api/me.json`, then posts directly to `https://www.reddit.com/api/submit` without driving the web composer UI.

```bash
mearl growth --payload '{"command":"reddit","input":{"operation":"submit","account":"example_user","subreddit":"chrome_extensions","title":"Post title","text":"Markdown body","flairId":"e4680b82-77da-11ef-90ee-46e1ee22a4bd"}}'
```

- Pass `text` for a Markdown self post (`kind: "self"`) or `url` for a link post (`kind: "link"`), not both.
- Optional fields: `flairId`, `flairText`, `sendReplies` (default `true`), `resubmit` (default `true`).
- Confirm the live state afterward with `reddit post <id>` (checks `removedByCategory` and `flair`).

## Reply to a post or comment via API (public write)

Only call `mearl growth reddit comment` after the user explicitly approves the target post/comment and reply text. Pass a fullname (`t1_<commentId>` or `t3_<postId>`) or a Reddit post/comment URL in `parent`.

```bash
mearl growth --payload '{"command":"reddit","input":{"operation":"comment","account":"example_user","parent":"t1_abc1234","text":"Thanks for the feedback!"}}'
```

## Attach an image without publishing

`reddit submit` submits text or link posts via `/api/submit`. When you need to attach an inline image in the Rich Text composer or add an image to an existing self post via `Edit Post`, use `mearl growth reddit upload` with a JSON payload in the same Mearl session as the open Reddit form. This is a private upload that never clicks Post or Save.

```bash
mearl growth --payload '{"command":"reddit","input":{"operation":"upload","tabId":123,"account":"example_user","filePath":"/absolute/path/diagram.jpg"}}'
```

- Supports local `.jpg`, `.jpeg`, `.png`, `.webp` and `.gif` images up to 20 MiB, relayed directly into Reddit's Shadow DOM file input.
- Keep the editor in **Rich Text** mode after uploading. Switching to Markdown mode on Reddit triggers a confirmation modal and drops embedded images.
- Check the required subreddit flair (for example `showcase` in `r/mcp`), title, body and image preview before manually submitting or authorizing publication.
