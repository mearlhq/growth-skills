import { stageVideo } from './video-upload.mjs';

function emptyUploader(selector, account) {
  const input = document.querySelector(selector);
  return location.origin === 'https://creator.xiaohongshu.com' && location.pathname === '/publish/publish' &&
    document.querySelector('.name-box')?.innerText.trim() === account &&
    document.querySelectorAll(selector).length === 1 && input.files.length === 0 &&
    input.parentElement.innerText.includes('上传视频');
}

export function upload(app, input) {
  return stageVideo(app, input, emptyUploader, 'input.upload-input[type="file"][accept*=".mp4"]');
}

// Profile cards can include a creator's own pending posts. Check the dashboard instead.
function readStatus(account, title, time) {
  if (location.origin !== 'https://creator.xiaohongshu.com' || location.pathname !== '/new/note-manager' ||
      document.querySelector('.name-box')?.innerText.trim() !== account) return null;
  const rows = [...document.querySelectorAll('.note-card')].filter(row =>
    row.querySelector('.note-card__title')?.innerText.trim() === title &&
    row.querySelector('.note-card__time')?.innerText.trim() === time);
  if (rows.length !== 1) return null;
  const tag = rows[0].querySelector('.note-card__tag')?.innerText.trim();
  if (tag === '审核中') return 'pending';
  if (tag === '未通过') return 'rejected';
  if (!tag && document.querySelector('.tab-item--active')?.innerText.trim() === '已发布') return 'published';
  return 'unknown';
}

export async function status(app, input) {
  const { tabId, account, title, time } = input;
  if (Object.keys(input).some(key => !['tabId', 'account', 'title', 'time'].includes(key)) ||
      !Number.isSafeInteger(tabId) || tabId < 1 ||
      ![account, title, time].every(s => typeof s === 'string' && s && s === s.trim()) ||
      !/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(time)) {
    throw new Error('Expected a numeric tabId, creator account, title and displayed time (YYYY-MM-DD HH:mm).');
  }
  const { result } = await app.invoke('page_eval', {
    tabId, expression: '(' + readStatus + ')', args: [account, title, time],
  });
  if (!['pending', 'rejected', 'published', 'unknown'].includes(result)) {
    throw new Error('Check the creator dashboard, signed-in account and one matching visible note.');
  }
  return { status: result };
}

function profileId(input) {
  const value = input.profile;
  if (Object.keys(input).length === 1 && typeof value === 'string') {
    const link = /^https?:\/\/(?:www\.)?xiaohongshu\.com\/user\/profile\/([a-f0-9]{24})\/?(?:[?#].*)?$/.exec(value);
    if (link) return link[1];
    if (/^[a-f0-9]{24}$/.test(value)) return value;
  }
  throw new Error('Expected a Xiaohongshu user ID or a /user/profile/ link.');
}

function publicState(html) {
  const raw = /<script[^>]*>\s*window\.__INITIAL_STATE__\s*=\s*(\{.*?\})\s*;?\s*<\/script>/s.exec(html)?.[1];
  if (!raw) throw new Error('Missing public Xiaohongshu data.');
  // Preserve quoted text, including the word "undefined". Never execute page scripts.
  const json = raw.replace(/"(?:[^"\\]|\\.)*"|\bundefined\b/g, token => token === 'undefined' ? 'null' : token);
  try {
    return JSON.parse(json);
  } catch {
    throw new Error('Unexpected Xiaohongshu page format.');
  }
}

function display(value) {
  return typeof value === 'string' && value.trim() ? value : null;
}

async function getPage(app, url, withCookies) {
  const { status, body } = await app.invoke('send_request', {
    method: 'GET', url, withCookies, responseType: 'text',
  });
  if (status !== 200 || typeof body !== 'string') throw new Error('Xiaohongshu request failed (HTTP ' + status + ').');
  return body;
}

function summarize({ id, noteCard }) {
  if (typeof id !== 'string' || !/^[a-f0-9]{24}$/.test(id) || !noteCard ||
      (noteCard.noteId != null && noteCard.noteId !== id)) return null;
  return { id, title: display(noteCard.displayTitle), likes: display(noteCard.interactInfo?.likedCount) };
}

export async function explore(app, input) {
  if (Object.keys(input).length) throw new Error('Explore takes no arguments.');
  const html = await getPage(app, 'https://www.xiaohongshu.com/explore', false);
  const batch = publicState(html)?.feed?.feeds;
  if (!Array.isArray(batch)) throw new Error('Public discovery feed unavailable.');
  const items = batch.filter(entry => entry.modelType === 'note').map(entry => {
    const note = summarize(entry);
    const author = entry.noteCard?.user?.userId;
    if (!note || typeof author !== 'string' || !/^[a-f0-9]{24}$/.test(author)) {
      throw new Error('Unexpected Xiaohongshu discovery card.');
    }
    return { ...note, authorUrl: 'https://www.xiaohongshu.com/user/profile/' + author };
  });
  if (batch.length && !items.length) throw new Error('No recognizable Xiaohongshu notes.');
  return { items };
}

export async function profile(app, input) {
  const id = profileId(input);
  const url = 'https://www.xiaohongshu.com/user/profile/' + id;
  const body = await getPage(app, url, true);
  const canonical = /<meta\s+property="og:url"\s+content="https:\/\/(?:www\.)?xiaohongshu\.com\/user\/profile\/([a-f0-9]{24})"/.exec(body);
  if (!canonical) throw new Error('Xiaohongshu profile unavailable. Check the connected browser login.');
  if (canonical[1] !== id) throw new Error('Mismatched Xiaohongshu profile.');
  const user = publicState(body)?.user;
  const page = user?.userPageData;
  if (page?.result?.success !== true || page.result.code !== 0 || !Array.isArray(page.interactions)) {
    throw new Error('Xiaohongshu profile metrics unavailable.');
  }
  const counter = type => display(page.interactions.find(row => row.type === type)?.count);
  const followers = counter('fans');
  const likesAndSaves = counter('interaction');
  if (followers === null && likesAndSaves === null) throw new Error('No public counters returned.');
  const batch = user.notes?.[0];
  if (!Array.isArray(batch)) return { url, followers, likesAndSaves, notes: null, omitted: null };
  const notes = batch.filter(row => row?.noteCard?.user?.userId === id).map(summarize).filter(Boolean);
  return { url, followers, likesAndSaves, notes, omitted: batch.length - notes.length };
}
