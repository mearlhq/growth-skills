import { stageVideo } from './video-upload.mjs';

function emptyComposer(selector, account) {
  const modal = document.querySelector('[aria-modal="true"][role="dialog"]');
  // Changing disclosure on an intent page can silently drop the attachment.
  return location.origin === 'https://x.com' && location.pathname === '/compose/post' &&
    /^@[A-Za-z0-9_]{1,15}$/.test(account) &&
    document.querySelector('[data-testid="AppTabBar_Profile_Link"]')?.getAttribute('href') === '/' + account.slice(1) &&
    !!modal?.querySelector('[data-testid="UserAvatar-Container-' + account.slice(1) + '"]') &&
    modal.querySelectorAll('[contenteditable="true"]').length === 1 &&
    !modal.querySelector('[data-testid="attachments"], video, [data-testid="removeMedia"]') &&
    document.querySelectorAll(selector).length === 1 && document.querySelector(selector).files.length === 0;
}

const IMAGE_EXT = /\.(?:jpe?g|png|webp|gif)$/i;
const ABS_PATH = /^(?:\/|[a-z]:[\\/]).+/i;

export async function upload(app, input) {
  const { tabId, account, filePath, filePaths, ...extra } = input || {};
  if (Object.keys(extra).length) {
    throw new Error('Expected tabId, exact account and filePath or filePaths.');
  }
  const hasSingle = filePath !== undefined;
  const hasMulti = filePaths !== undefined;
  if (hasSingle === hasMulti) {
    throw new Error('Expected tabId, exact account and either filePath or filePaths.');
  }
  // Keep single-MP4 path delegating directly to stageVideo.
  if (hasSingle && typeof filePath === 'string' && /\.mp4$/i.test(filePath)) {
    return stageVideo(app, input, emptyComposer, '[aria-modal="true"][role="dialog"] input[data-testid="fileInput"][accept*="video/mp4"]');
  }
  const list = hasMulti ? filePaths : [filePath];
  if (!['number', 'string'].includes(typeof tabId) || !/^[1-9]\d*$/.test(String(tabId)) ||
      !Number.isSafeInteger(Number(tabId)) || typeof account !== 'string' || !account ||
      account !== account.trim() || !Array.isArray(list) || list.length < 1 || list.length > 4 ||
      list.some(p => typeof p !== 'string' || !ABS_PATH.test(p) || !IMAGE_EXT.test(p) || /[\0\r\n]/.test(p))) {
    throw new Error('Expected tabId, exact account and an absolute MP4 filePath or 1-4 image paths.');
  }
  const id = Number(tabId);
  const selector = '[aria-modal="true"][role="dialog"] input[data-testid="fileInput"]';
  const { result } = await app.invoke('page_eval', {
    tabId: id, expression: '(' + emptyComposer + ')', args: [selector, account],
  });
  if (result !== true) throw new Error('Check the account, editor and empty media slot before uploading.');
  let res;
  try {
    res = await app.invoke('page_upload', {
      tabId: id, selector, files: list.map(p => ({ filePath: p })), observe: { network: false },
    });
  } catch {
    throw new Error('Upload not confirmed. Inspect the editor before retrying.');
  }
  if (res?.action?.success !== true) throw new Error('Check the editor. Upload was not confirmed.');
  return { tabId: id, status: 'file-selected', fileCount: list.length, published: false };
}

export function compose({ text, url, ...extra }) {
  if (Object.keys(extra).length || typeof text !== 'string' || !text.trim()) {
    throw new Error('Expected post text and an optional destination URL.');
  }
  const intent = new URL('https://x.com/intent/tweet');
  intent.searchParams.set('text', text);
  if (url !== undefined) {
    if (typeof url !== 'string') throw new Error('Expected a destination URL.');
    const target = new URL(url);
    if (!['http:', 'https:'].includes(target.protocol) || target.username || target.password) {
      throw new Error('Expected an HTTP(S) destination without credentials.');
    }
    intent.searchParams.set('url', target.href);
  }
  return { status: 'preview', composerUrl: intent.href };
}

function postId(input) {
  const value = input.post;
  if (Object.keys(input).length === 1 && typeof value === 'string') {
    const link = /^https?:\/\/(?:www\.|mobile\.)?(?:x|twitter)\.com\/(?:\w+|i\/web)\/status\/([1-9]\d*)\/?(?:[?#].*)?$/.exec(value);
    if (link) return link[1];
    if (/^[1-9]\d*$/.test(value)) return value;
  }
  throw new Error('Expected an X post ID as a string or a status link.');
}

async function read(app, options) {
  const { status, body } = await app.invoke('send_request', {
    method: 'GET', withCookies: false, ...options,
  });
  if (status === 429) throw new Error('X rate limit reached. Try again later.');
  if (status !== 200) throw new Error('X post request failed (HTTP ' + status + ').');
  return body;
}

export async function embed(app, input) {
  const id = postId(input);
  const data = await read(app, {
    url: 'https://publish.twitter.com/oembed', responseType: 'auto',
    params: { url: 'https://twitter.com/i/status/' + id, omit_script: 'true', hide_thread: 'true' },
  });
  const link = /^https:\/\/(?:x|twitter)\.com\/(\w+)\/status\/(\d+)$/.exec(data?.url);
  if (link?.[2] !== id || data.type !== 'rich' || typeof data.html !== 'string' || !data.html.includes('<blockquote')) {
    throw new Error('X did not return a matching public embed.');
  }
  return { id, url: data.url, author: link[1], embeddable: true };
}

// X embeds the focal post as a JSON string in the public HTML stream.
// Decode data only. Timeline entries can contain unrelated posts and quotes.
function focalPost(html) {
  if (typeof html !== 'string') throw new Error('Expected an X post page.');
  for (const match of html.matchAll(/value:("(?:[^"\\]|\\.)*")/g)) {
    if (!match[1].includes('tweet_result_by_rest_id')) continue;
    try {
      const data = JSON.parse(JSON.parse(match[1])).data;
      if (data?.tweet_result_by_rest_id) return data.tweet_result_by_rest_id.result;
    } catch {
      // Other stream records need not contain JSON.
    }
  }
  throw new Error('Public X post data unavailable or page format changed.');
}

function count(value) {
  return Number.isSafeInteger(value) && value >= 0 ? value : null;
}

export async function stats(app, input) {
  const id = postId(input);
  const url = 'https://x.com/i/status/' + id;
  const post = focalPost(await read(app, { url, responseType: 'text' }));
  if (post?.__typename !== 'Tweet' || post.rest_id !== id || !post.counts) {
    throw new Error('Unavailable or mismatched X post.');
  }
  const { favorite_count, reply_count, retweet_count, quote_count, bookmark_count } = post.counts;
  const views = post.views?.count;
  const metrics = {
    likes: count(favorite_count), replies: count(reply_count), reposts: count(retweet_count),
    quotes: count(quote_count), bookmarks: count(bookmark_count),
    views: typeof views === 'string' && /^\d+$/.test(views) ? count(Number(views)) : null,
  };
  if (Object.values(metrics).every(value => value === null)) throw new Error('No X post metrics available.');
  return { id, url, ...metrics };
}
