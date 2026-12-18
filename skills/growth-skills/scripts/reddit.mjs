import { readFile } from 'node:fs/promises';
import { basename, extname } from 'node:path';

const IMAGE_MIME = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
};
const MAX_IMAGE_BYTES = 20 * 1024 * 1024;

function parsePostTarget(input) {
  const value = input?.post;
  if (Object.keys(input || {}).length === 1 && typeof value === 'string') {
    const trimmed = value.trim();
    const urlMatch = /^https?:\/\/(?:www\.|old\.|new\.)?reddit\.com\/r\/([A-Za-z0-9_]+)\/comments\/([a-z0-9]+)(?:\/[^?#]*)?\/?(?:[?#].*)?$/i.exec(trimmed);
    if (urlMatch) return { subreddit: urlMatch[1], id: urlMatch[2].toLowerCase() };
    const shortMatch = /^https?:\/\/(?:www\.|old\.|new\.)?reddit\.com\/comments\/([a-z0-9]+)(?:\/[^?#]*)?\/?(?:[?#].*)?$/i.exec(trimmed);
    if (shortMatch) return { subreddit: null, id: shortMatch[1].toLowerCase() };
    const idMatch = /^(?:t3_)?([a-z0-9]{5,10})$/i.exec(trimmed);
    if (idMatch) return { subreddit: null, id: idMatch[1].toLowerCase() };
  }
  throw new Error('Expected a Reddit post ID or post URL.');
}

function parseUserTarget(input) {
  const keys = Object.keys(input || {});
  if (keys.some(k => !['user', 'limit'].includes(k)) || typeof input?.user !== 'string') {
    throw new Error('Expected a Reddit username (or profile URL) and optional limit (1-25).');
  }
  const trimmed = input.user.trim();
  const urlMatch = /^https?:\/\/(?:www\.|old\.|new\.)?reddit\.com\/(?:u|user)\/([A-Za-z0-9_-]{3,20})(?:\/.*)?$/i.exec(trimmed);
  const nameMatch = /^(?:u\/)?([A-Za-z0-9_-]{3,20})$/i.exec(trimmed);
  const user = urlMatch?.[1] ?? nameMatch?.[1];
  if (!user) throw new Error('Expected a valid Reddit username or profile URL.');

  let limit = 10;
  if (input.limit !== undefined) {
    const n = Number(input.limit);
    if (!Number.isSafeInteger(n) || n < 1 || n > 25) {
      throw new Error('Expected limit to be an integer between 1 and 25.');
    }
    limit = n;
  }
  return { user, limit };
}

function countInt(value) {
  return Number.isSafeInteger(value) ? value : null;
}

function countImages(data) {
  const ids = new Set();
  if (data.media_metadata && typeof data.media_metadata === 'object') {
    for (const [key, item] of Object.entries(data.media_metadata)) {
      if (item?.e === 'Image' || item?.m?.startsWith('image/')) ids.add(key);
    }
  }
  if (typeof data.selftext === 'string') {
    for (const m of data.selftext.matchAll(/https:\/\/(?:preview|i)\.redd\.it\/([A-Za-z0-9]+)\.[a-z]+/g)) {
      ids.add(m[1]);
    }
  }
  if (ids.size === 0 && data.post_hint === 'image') return 1;
  return ids.size;
}

async function fetchJson(app, url, params) {
  const { status, body } = await app.invoke('send_request', {
    method: 'GET',
    url,
    params,
    withCookies: true,
    responseType: 'auto',
  });
  if (status === 429) throw new Error('Reddit rate limit reached. Try again later.');
  if (status === 403 || status === 401) throw new Error('Reddit denied access (HTTP ' + status + '). Check your browser login.');
  if (status !== 200) throw new Error('Reddit request failed (HTTP ' + status + ').');
  if (!body || typeof body !== 'object') {
    throw new Error('Reddit returned a non-JSON response (login or challenge page).');
  }
  return body;
}

export async function post(app, input) {
  const { subreddit, id } = parsePostTarget(input);
  const url = subreddit
    ? `https://www.reddit.com/r/${subreddit}/comments/${id}.json`
    : `https://www.reddit.com/comments/${id}.json`;
  const body = await fetchJson(app, url);
  const data = Array.isArray(body) ? body[0]?.data?.children?.[0]?.data : null;
  if (!data || data.id?.toLowerCase() !== id) {
    throw new Error('Reddit post not found or mismatched.');
  }
  if (subreddit && data.subreddit?.toLowerCase() !== subreddit.toLowerCase()) {
    throw new Error('Reddit post subreddit did not match the requested URL.');
  }
  return {
    id: data.id,
    subreddit: data.subreddit ?? null,
    url: typeof data.permalink === 'string' ? 'https://www.reddit.com' + data.permalink : url.replace(/\.json$/, '/'),
    title: typeof data.title === 'string' ? data.title : null,
    author: typeof data.author === 'string' ? data.author : null,
    flair: typeof data.link_flair_text === 'string' && data.link_flair_text.trim() ? data.link_flair_text.trim() : null,
    score: countInt(data.score),
    upvoteRatio: typeof data.upvote_ratio === 'number' ? data.upvote_ratio : null,
    comments: countInt(data.num_comments),
    isSelf: typeof data.is_self === 'boolean' ? data.is_self : null,
    imageCount: countImages(data),
    removedByCategory: typeof data.removed_by_category === 'string' ? data.removed_by_category : null,
  };
}

export async function submitted(app, input) {
  const { user, limit } = parseUserTarget(input);
  const body = await fetchJson(app, `https://www.reddit.com/user/${user}/submitted.json`, { limit });
  const children = body?.data?.children;
  if (!Array.isArray(children)) {
    throw new Error('Unexpected Reddit submitted posts response.');
  }
  const posts = children
    .map(c => c?.data)
    .filter(d => d && typeof d.id === 'string')
    .map(d => ({
      id: d.id,
      subreddit: d.subreddit ?? null,
      url: typeof d.permalink === 'string' ? 'https://www.reddit.com' + d.permalink : null,
      title: typeof d.title === 'string' ? d.title : null,
      flair: typeof d.link_flair_text === 'string' && d.link_flair_text.trim() ? d.link_flair_text.trim() : null,
      score: countInt(d.score),
      comments: countInt(d.num_comments),
      removedByCategory: typeof d.removed_by_category === 'string' ? d.removed_by_category : null,
    }));
  return { user, count: posts.length, posts };
}

function inspectComposer() {
  const isReddit = location.origin === 'https://www.reddit.com';
  const editRoot = document.querySelector('edit-post-form');
  const submitRoot = document.querySelector('#post-submit-form');
  const root = editRoot || submitRoot;
  if (!isReddit || !root) return { ok: false, reason: 'composer' };
  const findAll = (r, fn, out = []) => {
    if (!r) return out;
    for (const el of r.querySelectorAll('*')) {
      if (fn(el)) out.push(el);
      if (el.shadowRoot) findAll(el.shadowRoot, fn, out);
    }
    return out;
  };
  const inputs = findAll(root, el => el.tagName === 'INPUT' && el.type === 'file' && /image/i.test(el.accept || ''));
  if (!inputs.length) return { ok: false, reason: 'rich-text' };
  return { ok: true, mode: editRoot ? 'edit' : 'submit' };
}

function attachShadowImage(base64, fileName, mime) {
  const editRoot = document.querySelector('edit-post-form');
  const submitRoot = document.querySelector('#post-submit-form');
  const root = editRoot || submitRoot;
  if (!root) return { ok: false };
  const findAll = (r, fn, out = []) => {
    if (!r) return out;
    for (const el of r.querySelectorAll('*')) {
      if (fn(el)) out.push(el);
      if (el.shadowRoot) findAll(el.shadowRoot, fn, out);
    }
    return out;
  };
  const fileInput = findAll(root, el => el.tagName === 'INPUT' && el.type === 'file' && /image/i.test(el.accept || ''))[0];
  if (!fileInput) return { ok: false };
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const file = new File([bytes], fileName, { type: mime });
  const dt = new DataTransfer();
  dt.items.add(file);
  fileInput.files = dt.files;
  fileInput.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
  fileInput.dispatchEvent(new Event('change', { bubbles: true, composed: true }));
  return { ok: true, mode: editRoot ? 'edit' : 'submit' };
}

export async function upload(app, input) {
  const { tabId, account, filePath } = input || {};
  if (Object.keys(input || {}).some(k => !['tabId', 'account', 'filePath'].includes(k)) ||
      !['number', 'string'].includes(typeof tabId) || !/^[1-9]\d*$/.test(String(tabId)) ||
      !Number.isSafeInteger(Number(tabId)) || typeof account !== 'string' || !account ||
      account !== account.trim() || typeof filePath !== 'string' ||
      !/^(?:\/|[a-z]:[\\/]).+/i.test(filePath) || /[\0\r\n]/.test(filePath)) {
    throw new Error('Expected tabId, exact Reddit account and an absolute image filePath.');
  }
  const mime = IMAGE_MIME[extname(filePath).toLowerCase()];
  if (!mime) {
    throw new Error('Expected a local JPG, PNG, WEBP or GIF image filePath.');
  }
  const expectedUser = account.replace(/^u\//i, '');
  if (!/^[A-Za-z0-9_-]{3,20}$/.test(expectedUser)) {
    throw new Error('Expected a valid Reddit username in account.');
  }

  const me = await fetchJson(app, 'https://www.reddit.com/api/me.json');
  const signedIn = me?.data?.name;
  if (typeof signedIn !== 'string' || signedIn.toLowerCase() !== expectedUser.toLowerCase()) {
    throw new Error('Check the signed-in Reddit account.');
  }

  const id = Number(tabId);
  const check = await app.invoke('page_eval', { tabId: id, expression: '(' + inspectComposer + ')()' });
  if (!check?.result?.ok) {
    throw new Error('Open a Reddit Rich Text post composer or Edit Post form before uploading.');
  }

  const buf = await readFile(filePath);
  if (!buf.length || buf.length > MAX_IMAGE_BYTES) {
    throw new Error('Image file must be non-empty and under 20 MiB.');
  }

  const attached = await app.invoke('page_eval', {
    tabId: id,
    expression: '(' + attachShadowImage + ')',
    args: [buf.toString('base64'), basename(filePath), mime],
  });
  if (!attached?.result?.ok) {
    throw new Error('Upload not confirmed. Inspect the Reddit editor before retrying.');
  }
  return { tabId: id, mode: attached.result.mode, status: 'file-selected', published: false };
}
