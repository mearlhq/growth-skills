import { createCipheriv, createHash } from 'node:crypto';
import { extname, isAbsolute } from 'node:path';

const POST_ORIGIN = 'https://post.smzdm.com';
const ZHIYOU_ORIGIN = 'https://zhiyou.smzdm.com';
const MAX_TITLE_LENGTH = 30;
const EMPTY_TIME = '0000-00-00 00:00:00';

function fields(input, allowed) {
  if (!input || typeof input !== 'object' || Array.isArray(input) ||
      Object.keys(input).some(key => !allowed.includes(key))) {
    throw new Error('Unexpected SMZDM input fields.');
  }
}

function text(value, label) {
  if (typeof value !== 'string' || !value.trim()) throw new Error('Missing ' + label + '.');
  return value;
}

function accountId(value) {
  if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value)) {
    throw new Error('Use a positive decimal string for the SMZDM account ID.');
  }
  return value;
}

function parseArticleId(value) {
  const raw = text(value, 'articleId').trim();
  if (/^[a-z0-9]{4,32}$/i.test(raw)) return raw;
  let parsed;
  try {
    parsed = new URL(raw);
  } catch {
    throw new Error('Invalid SMZDM draft ID or edit URL.');
  }
  if (parsed.protocol !== 'https:' || parsed.hostname !== 'post.smzdm.com') {
    throw new Error('Expected a post.smzdm.com edit URL.');
  }
  const match = parsed.pathname.match(/^\/edit\/([a-z0-9]{4,32})\/?$/i);
  if (!match) throw new Error('Could not parse SMZDM draft ID from URL.');
  return match[1];
}

function normalizeUrl(url) {
  if (typeof url !== 'string' || !url.trim()) return '';
  const trimmed = url.trim();
  if (trimmed.startsWith('//')) return 'https:' + trimmed;
  return trimmed;
}

function validateHttpUrl(value, label) {
  const raw = text(value, label).trim();
  let parsed;
  try {
    parsed = new URL(raw);
  } catch {
    throw new Error('Invalid ' + label + '.');
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('Expected an http(s) URL for ' + label + '.');
  }
  return parsed.toString();
}

function appendFormValue(pairs, key, value) {
  if (value === undefined || value === null) return;
  if (Array.isArray(value)) {
    value.forEach((item, index) => appendFormValue(pairs, `${key}[${index}]`, item));
    return;
  }
  if (typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) {
      appendFormValue(pairs, `${key}[${k}]`, v);
    }
    return;
  }
  pairs.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`);
}

export function encodeForm(obj) {
  const pairs = [];
  for (const [key, value] of Object.entries(obj)) {
    appendFormValue(pairs, key, value);
  }
  return pairs.join('&');
}

export function countText(html) {
  const stripped = String(html || '')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&[a-z#0-9]+;/gi, 'x')
    .replace(/[\s\u3000]+/g, '');
  return [...stripped].length;
}

export function computeAwne(smzdmId, wne) {
  const id = accountId(String(smzdmId));
  const count = Number.isInteger(wne) && wne >= 0 ? wne : 0;
  const keyStr = createHash('md5').update(`${id}-${count}-smzdm.com`).digest('hex');
  const plaintext = Buffer.from(String(count), 'utf8').toString('base64');
  const cipher = createCipheriv('aes-256-ecb', Buffer.from(keyStr, 'utf8'), null);
  return Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]).toString('base64');
}

function extractImages(html) {
  const images = [];
  const seen = new Set();
  const regex = /<img\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/gi;
  let match;
  while ((match = regex.exec(String(html || ''))) !== null) {
    const src = normalizeUrl(match[1]);
    if (!src || seen.has(src)) continue;
    seen.add(src);
    images.push({
      pic_url: src,
      original_drawing: '0',
      image_tag: '',
      other_data: '',
      image_product_tag: '',
    });
  }
  return images;
}

export function normalizeEditorHtml(html) {
  // SMZDM's Tiptap image node is block-level; unwrap standalone <p><img ...></p>
  return String(html || '').replace(/<p>\s*(<img\b[^>]*>(?:\s*<\/img>)?)\s*<\/p>/gi, '$1');
}

export function computeCoverCrop(width, height) {
  const w = Math.floor(Number(width));
  const h = Math.floor(Number(height));
  if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) {
    throw new Error('Invalid image dimensions for SMZDM cover crop.');
  }
  const ratio = w / h;
  const targets = [4 / 3, 1, 3 / 4];
  let best = targets[0];
  let bestDiff = Math.abs(Math.log(ratio / best));
  for (const t of targets.slice(1)) {
    const diff = Math.abs(Math.log(ratio / t));
    if (diff < bestDiff) {
      best = t;
      bestDiff = diff;
    }
  }
  let cropW = w;
  let cropH = h;
  if (ratio > best) {
    cropW = Math.max(1, Math.round(h * best));
  } else if (ratio < best) {
    cropH = Math.max(1, Math.round(w / best));
  }
  const x = Math.max(0, Math.round((w - cropW) / 2));
  const y = Math.max(0, Math.round((h - cropH) / 2));
  return { x, y, width: cropW, height: cropH, originalWidth: w, originalHeight: h };
}

async function sendJson(app, { url, method = 'GET', headers, body, formData, files }) {
  const response = await app.invoke('send_request', {
    url,
    method,
    withCookies: true,
    responseType: 'auto',
    ...(headers ? { headers } : {}),
    ...(body !== undefined ? { body } : {}),
    ...(formData !== undefined ? { formData } : {}),
    ...(files !== undefined ? { files } : {}),
  });
  if (response.status !== 200) {
    throw new Error(`SMZDM request failed (HTTP ${response.status}).`);
  }
  if (!response.body || typeof response.body !== 'object') {
    throw new Error('SMZDM returned a non-JSON response. Check login and access.');
  }
  return response.body;
}

async function sendApi(app, path, { method = 'POST', form, headers } = {}) {
  const reqHeaders = { ...(headers || {}) };
  let body;
  if (method === 'POST') {
    reqHeaders['Content-Type'] = 'application/x-www-form-urlencoded; charset=UTF-8';
    body = form ? encodeForm(form) : '';
  }
  const result = await sendJson(app, {
    url: POST_ORIGIN + path,
    method,
    headers: Object.keys(reqHeaders).length ? reqHeaders : undefined,
    body,
  });
  if (result.error_code !== 0) {
    const msg = typeof result.error_msg === 'string' && result.error_msg.trim()
      ? `: ${result.error_msg.trim()}`
      : '';
    throw new Error(`SMZDM API refused the request (code ${result.error_code}${msg}).`);
  }
  return result.data;
}

export async function account(app, input) {
  fields(input, []);
  const data = await sendJson(app, {
    url: `${ZHIYOU_ORIGIN}/user/info/jsonp_get_current`,
    method: 'GET',
  });
  const id = typeof data.smzdm_id === 'string' || typeof data.smzdm_id === 'number'
    ? String(data.smzdm_id).trim()
    : '';
  if (!/^[1-9]\d*$/.test(id)) {
    throw new Error('No signed-in SMZDM account found. Sign in to smzdm.com in the connected browser.');
  }
  return {
    account: id,
    nickname: typeof data.nickname === 'string' ? data.nickname.trim() : '',
  };
}

async function verifyAccount(app, expected) {
  const expectedId = accountId(expected);
  const current = await account(app, {});
  if (current.account !== expectedId) {
    throw new Error('The signed-in SMZDM account changed.');
  }
  return current;
}

export async function topics(app, input) {
  fields(input, ['keyword', 'articleId']);
  const keyword = text(input.keyword, 'keyword').trim();
  const articleId = input.articleId !== undefined ? parseArticleId(input.articleId) : '';
  const data = await sendApi(app, '/api/editor/topics/search', {
    method: 'POST',
    form: {
      article_id: articleId,
      editor_from: 'long_article',
      keyword,
    },
  });
  const rows = Array.isArray(data?.rows) ? data.rows : [];
  return {
    keyword,
    topics: rows
      .filter(row => row && typeof row === 'object' && row.tag_type === 'tag' && row.topic_id)
      .map(row => ({
        topicId: String(row.topic_id),
        title: String(row.article_title ?? row.topic_title ?? '').trim(),
        expose: typeof row.article_main_scence_expose === 'string' ? row.article_main_scence_expose : '',
      })),
  };
}

function normalizeDraft(draft, smzdmId) {
  const id = parseArticleId(String(draft?.article_id || draft?.article_hash_id || ''));
  const title = typeof draft.article_title === 'string' ? draft.article_title : '';
  const html = typeof draft.article_content === 'string' ? draft.article_content : '';
  const coverUrl = normalizeUrl(draft.article_image?.pic_url || draft.square_pic_url || '');
  const coverWidth = Number(draft.article_image?.pic_width) || 0;
  const coverHeight = Number(draft.article_image?.pic_height) || 0;
  const topicList = Array.isArray(draft.topic_list)
    ? draft.topic_list
      .filter(t => t && typeof t === 'object' && Number(t.topic_id) > 0)
      .map(t => ({
        topicId: String(t.topic_id),
        title: String(t.article_title ?? t.topic_title ?? t.title ?? '').trim(),
      }))
    : [];
  const submitTime = typeof draft.submit_time === 'string' ? draft.submit_time : '';
  const publishTime = typeof draft.publishtime === 'string' ? draft.publishtime : '';
  const submitted = Boolean(submitTime && submitTime !== EMPTY_TIME);
  const createStateType = Number(draft.create_state_type) || 0;
  const aiStateType = Number(draft.ai_state_type) || 0;
  const anonymous = Number(draft.anonymous) || 0;
  const snapshot = {
    account: smzdmId,
    articleId: id,
    title,
    html,
    coverUrl,
    coverWidth,
    coverHeight,
    topicList,
    createStateType,
    aiStateType,
    anonymous,
    submitted,
  };
  const revision = createHash('sha256').update(JSON.stringify(snapshot)).digest('hex');
  return {
    account: smzdmId,
    articleId: id,
    url: `${POST_ORIGIN}/edit/${id}`,
    title,
    html,
    wordCount: countText(html),
    cover: { url: coverUrl, width: coverWidth, height: coverHeight },
    topics: topicList,
    createStateType,
    aiStateType,
    anonymous,
    submitted,
    submitTime: submitted ? submitTime : null,
    publishTime: publishTime && publishTime !== EMPTY_TIME ? publishTime : null,
    revision,
    _raw: draft,
  };
}

async function fetchDraft(app, articleId, smzdmId) {
  const data = await sendApi(app, `/api/draft/${articleId}`, { method: 'POST', form: {} });
  if (!data || typeof data !== 'object') {
    throw new Error('SMZDM returned an empty draft response.');
  }
  return normalizeDraft(data, smzdmId);
}

export async function review(app, input) {
  fields(input, ['articleId']);
  const articleId = parseArticleId(input.articleId);
  const current = await account(app, {});
  const { _raw, ...draft } = await fetchDraft(app, articleId, current.account);
  return draft;
}

function guessImageMime(filePath) {
  switch (extname(filePath).toLowerCase()) {
    case '.png': return 'image/png';
    case '.gif': return 'image/gif';
    case '.webp': return 'image/webp';
    default: return 'image/jpeg';
  }
}

export async function upload(app, input) {
  fields(input, ['articleId', 'imageUrl', 'filePath']);
  const articleId = parseArticleId(input.articleId);
  const hasUrl = input.imageUrl !== undefined;
  const hasFile = input.filePath !== undefined;
  if (hasUrl === hasFile) {
    throw new Error('Provide exactly one of imageUrl or filePath for smzdm upload.');
  }
  if (hasFile) {
    const filePath = text(input.filePath, 'filePath').trim();
    if (!isAbsolute(filePath)) throw new Error('Expected an absolute filePath for smzdm upload.');
    const response = await sendJson(app, {
      url: `${POST_ORIGIN}/api/images/upload/local`,
      method: 'POST',
      formData: {
        id: 'WU_FILE_0',
        type: guessImageMime(filePath),
        article_id: articleId,
      },
      files: [{ fieldName: 'imgFile', filePath }],
    });
    if (response.error_code !== 0) {
      const msg = typeof response.error_msg === 'string' && response.error_msg.trim()
        ? `: ${response.error_msg.trim()}`
        : '';
      throw new Error(`SMZDM local image upload failed (code ${response.error_code}${msg}).`);
    }
    const picUrl = normalizeUrl(response.data?.url);
    if (!picUrl) throw new Error('SMZDM local image upload did not return a url.');
    return {
      articleId,
      filePath,
      picUrl,
      insertId: response.data?.id !== undefined ? String(response.data.id) : null,
    };
  }
  const imageUrl = validateHttpUrl(input.imageUrl, 'imageUrl');
  const data = await sendApi(app, '/ajax_upload_all_online_img', {
    method: 'POST',
    form: { article_id: articleId, image_url: imageUrl },
  });
  const picUrl = normalizeUrl(data?.pic_url);
  if (!picUrl) throw new Error('SMZDM image upload did not return a pic_url.');
  return {
    articleId,
    imageUrl,
    picUrl,
    insertId: data?.insert_id !== undefined ? String(data.insert_id) : null,
  };
}

async function fetchCsrfToken(app) {
  const data = await sendApi(app, '/api/editor/get_token', { method: 'GET' });
  const token = typeof data?.token === 'string' ? data.token.trim() : '';
  if (!token) throw new Error('SMZDM CSRF token was empty.');
  return token;
}

function normalizeTopicInputs(items) {
  if (items === undefined) return undefined;
  if (!Array.isArray(items)) throw new Error('Expected topics to be an array.');
  return items.map(item => {
    if (!item || typeof item !== 'object') throw new Error('Invalid topic item.');
    const topicId = accountId(String(item.topicId ?? item.topic_id ?? ''));
    const title = text(item.title ?? item.article_title ?? '', 'topic title').trim();
    return { topic_id: topicId, article_title: title };
  });
}

function buildSubmitPayload({ smzdmId, articleId, submitType, title, html, cover, topicsList, raw, overrides = {} }) {
  const normalizedHtml = normalizeEditorHtml(html);
  const wne = countText(normalizedHtml);
  const awne = computeAwne(smzdmId, wne);
  const hasCover = Boolean(cover?.url);
  const pictureThreeScale = hasCover ? 1 : 0;
  const payload = {
    article_id: articleId,
    submit_type: submitType,
    ai_title: '',
    title,
    series_title: raw?.series_title || '',
    focus_image: cover?.url || '',
    series_order_id: raw?.series_order_id ?? 0,
    series_id: raw?.series_id ?? 0,
    anonymous: overrides.anonymous ?? Number(raw?.anonymous) ?? 0,
    first_publish: raw?.first_publish ?? 0,
    remark: raw?.remark || '',
    editorValue: normalizedHtml,
    create_state_type: overrides.createStateType ?? Number(raw?.create_state_type) ?? 0,
    ai_state_type: overrides.aiStateType ?? Number(raw?.ai_state_type) ?? 0,
    topic_list: topicsList,
    tag_list: Array.isArray(raw?.tag_list) ? raw.tag_list : [],
    square_pic_url: cover?.squareUrl || raw?.square_pic_url || '',
    picture_three_scale: pictureThreeScale,
    ...(pictureThreeScale === 1 && cover?.width > 0 && cover?.height > 0
      ? { pic_width: cover.width, pic_height: cover.height }
      : {}),
    cover_image_rectangle: '',
    cover_image_square: '',
    custom_topics: '',
    group_id: raw?.group_id || '',
    awne,
    wne,
    image_list: extractImages(normalizedHtml),
    ai_outline_log_ids: '',
  };
  return payload;
}

async function prepareCover(app, articleId, picUrl) {
  const orig = await sendApi(app, '/api/image/original', {
    method: 'POST',
    form: { article_id: articleId, pic_url: picUrl },
  });
  const originalUrl = normalizeUrl(orig?.original_url);
  if (!originalUrl) throw new Error('SMZDM /api/image/original did not return original_url.');
  const crop = computeCoverCrop(orig.width, orig.height);
  const cropperData = JSON.stringify({
    x: crop.x,
    y: crop.y,
    width: crop.width,
    height: crop.height,
    rotate: 0,
    scaleX: 1,
    scaleY: 1,
  });
  const cropped = await sendApi(app, '/api/image/crop', {
    method: 'POST',
    form: {
      cut_pic_list: [{
        src_x: crop.x,
        src_y: crop.y,
        src_w: crop.width,
        src_h: crop.height,
        article_id: articleId,
        size_w: crop.width,
        size_h: crop.height,
        cropperData,
        original_pic_height: crop.originalHeight,
        original_pic_width: crop.originalWidth,
        cutUrl: originalUrl,
        is_head: 1,
        picture_three_scale: 1,
      }],
    },
  });
  const item = Array.isArray(cropped) ? cropped[0] : cropped;
  const croppedUrl = normalizeUrl(item?.pic_url);
  if (!croppedUrl) throw new Error('SMZDM /api/image/crop did not return a cropped cover URL.');
  return {
    url: croppedUrl,
    squareUrl: normalizeUrl(item?.square_pic_url),
    width: Number(item?.width) || crop.width,
    height: Number(item?.height) || crop.height,
  };
}

export async function save(app, input) {
  fields(input, [
    'account', 'articleId', 'title', 'html', 'coverUrl', 'coverWidth', 'coverHeight',
    'topics', 'createStateType', 'aiStateType', 'anonymous',
  ]);
  const current = await verifyAccount(app, input.account);
  const title = text(input.title, 'title').trim();
  if ([...title].length > MAX_TITLE_LENGTH) {
    throw new Error(`SMZDM title must be at most ${MAX_TITLE_LENGTH} characters (got ${[...title].length}).`);
  }
  const html = normalizeEditorHtml(text(input.html, 'html'));
  const parsedTopics = normalizeTopicInputs(input.topics);
  let articleId;
  if (input.articleId !== undefined) {
    articleId = parseArticleId(input.articleId);
  } else {
    const created = await sendApi(app, '/ajax_create_caogao', { method: 'GET' });
    articleId = parseArticleId(String(created || ''));
  }
  const existing = await fetchDraft(app, articleId, current.account);
  if (existing.submitted) {
    throw new Error('This SMZDM article is already submitted. Create a new draft instead.');
  }
  let cover = {
    url: existing.cover.url,
    squareUrl: normalizeUrl(existing._raw?.square_pic_url),
    width: existing.cover.width,
    height: existing.cover.height,
  };
  if (input.coverUrl !== undefined) {
    const rawCover = validateHttpUrl(normalizeUrl(input.coverUrl), 'coverUrl');
    if (/^https?:\/\/a\.zdmimg\.com\//i.test(rawCover)) {
      cover = {
        url: rawCover,
        squareUrl: normalizeUrl(existing._raw?.square_pic_url),
        width: input.coverWidth !== undefined ? Number(input.coverWidth) : existing.cover.width,
        height: input.coverHeight !== undefined ? Number(input.coverHeight) : existing.cover.height,
      };
    } else {
      cover = await prepareCover(app, articleId, rawCover);
    }
  }
  const topicsList = parsedTopics ?? existing.topics.map(t => ({ topic_id: t.topicId, article_title: t.title }));
  const token = await fetchCsrfToken(app);
  const payload = buildSubmitPayload({
    smzdmId: current.account,
    articleId,
    submitType: 'manul_save',
    title,
    html,
    cover,
    topicsList,
    raw: existing._raw,
    overrides: {
      createStateType: input.createStateType,
      aiStateType: input.aiStateType,
      anonymous: input.anonymous,
    },
  });
  await sendApi(app, '/api/editor/article/submit', {
    method: 'POST',
    headers: { _csrf_token: token },
    form: payload,
  });
  const { _raw, ...saved } = await fetchDraft(app, articleId, current.account);
  if (saved.title.trim() !== title) {
    throw new Error('Saved SMZDM draft title could not be verified.');
  }
  return { status: 'draft', ...saved };
}

export async function publish(app, input) {
  fields(input, ['account', 'articleId', 'revision']);
  const current = await verifyAccount(app, input.account);
  const articleId = parseArticleId(input.articleId);
  if (typeof input.revision !== 'string' || !/^[a-f0-9]{64}$/.test(input.revision)) {
    throw new Error('Use the revision from smzdm review or smzdm save.');
  }
  const draft = await fetchDraft(app, articleId, current.account);
  if (draft.submitted) {
    throw new Error('This SMZDM draft has already been submitted. Refusing to republish.');
  }
  if (draft.revision !== input.revision) {
    throw new Error('SMZDM draft changed since review. Review the new revision first.');
  }
  if (!draft.title.trim() || [...draft.title.trim()].length > MAX_TITLE_LENGTH) {
    throw new Error(`SMZDM title must be 1–${MAX_TITLE_LENGTH} characters before publishing.`);
  }
  if (!draft.html.trim()) {
    throw new Error('SMZDM article body is empty.');
  }
  if (!draft.cover.url) {
    throw new Error('SMZDM requires a cover image before publishing.');
  }
  await verifyAccount(app, input.account);
  const token = await fetchCsrfToken(app);
  const payload = buildSubmitPayload({
    smzdmId: current.account,
    articleId,
    submitType: 'submit',
    title: draft.title,
    html: draft.html,
    cover: draft.cover,
    topicsList: draft.topics.map(t => ({ topic_id: t.topicId, article_title: t.title })),
    raw: draft._raw,
  });
  try {
    await sendApi(app, '/api/editor/article/submit', {
      method: 'POST',
      headers: { _csrf_token: token },
      form: payload,
    });
  } catch (err) {
    throw new Error(`SMZDM publication not confirmed (${err.message}). Check the creator dashboard before any retry.`);
  }
  return {
    status: 'submitted',
    account: current.account,
    articleId,
    url: `${POST_ORIGIN}/edit/${articleId}`,
    title: draft.title,
  };
}
