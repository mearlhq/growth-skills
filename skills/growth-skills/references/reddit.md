# Reddit

Use the signed-in desktop browser session for Reddit reads and image staging. Reddit frequently serves an HTML challenge to unauthenticated clients.

## Inspect a post or recent submissions

Pass a post ID (`1ynq88k` or `t3_1ynq88k`) or a full `reddit.com` post link.

- `mearl growth reddit-post <post>` returns `id`, `subreddit`, `url`, `title`, `author`, `flair`, `score`, `upvoteRatio`, `comments`, `isSelf`, `imageCount` and `removedByCategory`. A non-null `removedByCategory` indicates moderator or AutoMod removal.
- `mearl growth reddit-submitted <user> [limit]` lists up to 25 recent submissions for a username (or `u/<name>` / profile URL), including `removedByCategory` and `url`. Use this to confirm a post permalink when Reddit redirects to the subreddit feed after submission.

## Attach an image without publishing

Use `mearl growth reddit-upload` with a JSON payload in the same Mearl session as the open Reddit post composer (`/r/<sub>/submit`) or `Edit Post` form. This is a private upload that never clicks Post or Save.

```bash
mearl growth --payload '{"command":"reddit-upload","input":{"tabId":123,"account":"example_user","filePath":"/absolute/path/diagram.jpg"}}'
```

- Supports local `.jpg`, `.jpeg`, `.png`, `.webp` and `.gif` images up to 20 MiB, relayed directly into Reddit's Shadow DOM file input.
- Keep the editor in **Rich Text** mode after uploading. Switching to Markdown mode on Reddit triggers a confirmation modal and drops embedded images.
- Check the required subreddit flair (for example `showcase` in `r/mcp`), title, body and image preview before manually submitting or authorizing publication.
