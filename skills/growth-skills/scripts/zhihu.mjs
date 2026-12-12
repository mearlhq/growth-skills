import { createHash } from 'node:crypto';

// The web editor owns sign-in, moderation and optional cross-posting. Keep it in
// the same inspected tab and check the site's receipt after a single click.
const answerUrl = /^https:\/\/www\.zhihu\.com\/question\/[1-9]\d*\/answer\/([1-9]\d*)$/;

function tab(input, allowed) {
  if (Object.keys(input).some(k => !allowed.includes(k)) ||
      !['string', 'number'].includes(typeof input.tabId) || !/^[1-9]\d*$/.test(input.tabId) ||
      !Number.isSafeInteger(Number(input.tabId))) throw new Error('Expected the inspected Zhihu tabId.');
  return Number(input.tabId);
}

function inspectPage() {
  const answer = document.querySelector('.AnswerItem');
  const text = el => el?.innerText?.replace(/\u200b/g, '').trim() || '';
  const actions = answer?.querySelector('.ContentItem-actions');
  const account = document.querySelector('header img[alt^="点击打开"][alt$="的主页"]')?.alt;
  const trigger = text(actions?.querySelector('button.ContentItem-action'));
  const panels = trigger === '收起评论'
    ? [...document.body.innerText.matchAll(/^(\d+ 条评论)\n默认\n最新$/gm)] : [];
  return {
    url: location.href,
    matched: [...answer?.querySelectorAll('meta[itemprop="url"]') || []].some(m => m.content === location.href),
    title: text(document.querySelector('main h1')),
    author: text(answer?.querySelector('.AuthorInfo-name')),
    account: account?.slice(4, -3) || null,
    votes: actions?.querySelector('[aria-label^="赞同"]')?.ariaLabel,
    saved: text(actions?.querySelector('[aria-label="收藏"], [aria-label="取消收藏"]')),
    trigger, panelCount: panels.length === 1 ? panels[0][1] : null,
    editor: !!document.querySelector('[contenteditable="true"]'),
  };
}

function exactCount(label, pattern) {
  const raw = label?.trim().match(pattern)?.[1];
  return raw && Number.isSafeInteger(Number(raw)) ? Number(raw) : null;
}

async function read(app, tabId) {
  const { result: state } = await app.invoke('page_eval', { tabId, expression: '(' + inspectPage + ')()' });
  const id = state?.url?.match(answerUrl)?.[1];
  if (!id || !state.matched || !state.title || !state.author) {
    throw new Error('Open the canonical Zhihu answer page and check access or login before continuing.');
  }
  const { url, title, author, account, trigger } = state;
  const answer = { id, url, title, author, account, upvotes: exactCount(state.votes, /^赞同\s*(\d+)$/),
    favorites: exactCount(state.saved, /^(\d+)$/),
    comments: exactCount(state.panelCount ?? trigger, /^(\d+)\s*条评论$/) };
  return { answer, trigger, editor: state.editor };
}

export async function answer(app, input) {
  return (await read(app, tab(input, ['tabId']))).answer;
}

// Draft.js maintains its own state. Replacing the contenteditable's text leaves
// the placeholder visible and the submit button disabled. Paste plain text only.
function editorState(target, paste) {
  const editors = document.querySelectorAll('div.public-DraftEditor-content[contenteditable="true"]');
  const editor = editors[0];
  const account = document.querySelector('header img[alt^="点击打开"][alt$="的主页"]')?.alt;
  const buttons = [...document.querySelectorAll('button')].filter(b => b.innerText.trim() === '发布');
  const share = [...document.querySelectorAll('span')].find(el => el.textContent === '同时发布到想法');
  if (location.href !== target.url || account !== '点击打开' + target.account + '的主页' ||
      editors.length !== 1 || buttons.length !== 1 || !share?.parentElement.querySelector('.ZDI--RadioButtonOff16') ||
      !document.querySelector('.AnswerItem .ContentItem-actions')?.innerText.includes('收起评论') ||
      !document.body.innerText.includes('默认') || !document.body.innerText.includes('最新')) return false;
  if (!paste) return !buttons[0].disabled && editor.innerText.trim() === target.text;
  if (editor.innerText.trim() || document.body.innerText.includes(target.text)) return false;
  editor.focus();
  const clipboardData = new DataTransfer();
  clipboardData.setData('text/plain', target.text);
  editor.dispatchEvent(new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData }));
  return true;
}

export async function comment(app, input) {
  const tabId = tab(input, ['tabId', 'url', 'author', 'account', 'text']);
  const { url, author, account, text } = input;
  if (![url, author, account, text].every(s => typeof s === 'string' && s && s === s.trim()) ||
      !answerUrl.test(url) || /[\u0000-\u001f<>]/.test(text)) {
    throw new Error('Expected canonical URL, answer author, account and one plain-text comment.');
  }
  const { answer: before, trigger, editor } = await read(app, tabId);
  if (before.url !== url || before.account !== account || before.author !== author ||
      editor || !/^(\d+\s*条评论|添加评论)$/.test(trigger)) {
    throw new Error('Check the account, answer and closed comment panel. No comment sent.');
  }
  const root = '/api/v4/comment_v5/answers/' + before.id + '/';
  const { cursor } = await app.invoke('tab_checkpoint', { tabId });
  if (!cursor) throw new Error('No observation cursor. No comment sent.');
  const open = await app.invoke('page_click', {
    tabId, scope: '.AnswerItem .ContentItem-actions', text: trigger, exact: false, role: 'button',
  });
  if (!open.action?.success) throw new Error('Cannot open the answer comments.');
  const editorSelector = 'div.public-DraftEditor-content[contenteditable="true"]';
  await app.invoke('page_wait', { tabId, selector: editorSelector, state: 'visible', timeout: 5000 });
  const { requests } = await app.invoke('get_requests', {
    tabId, after: cursor, filter: root + 'root_comment', includeBody: false,
  });
  if (!requests?.some(r => r.apiName === root + 'root_comment' && r.status === 200)) {
    throw new Error('Could not verify the comment panel for this answer.');
  }
  const params = { tabId, expression: String(editorState) };
  const target = { url, account, text };
  const filled = await app.invoke('page_eval', { ...params, args: [target, true], observe: { network: false } });
  if (!filled.action?.data?.result || !(await app.invoke('page_eval', { ...params, args: [target, false] })).result) {
    throw new Error('Check for duplicates, a draft, cross-posting or a changed editor. No comment sent.');
  }

  const unknown = 'Zhihu submission unconfirmed. Check the original answer before any retry.';
  try {
    const click = await app.invoke('page_click', { tabId, text: '发布', role: 'button', exact: true });
    if (!click.action?.success) throw new Error();
    const { requests: sent } = await app.invoke('get_requests', {
      tabId, after: cursor, filter: root + 'comment$', includeBody: true, count: 2,
    });
    const posts = sent.filter(r => r.method === 'POST' && r.apiName === root + 'comment');
    const receipt = posts[0]?.responseBody;
    const escaped = text.replaceAll('&', '&amp;');
    if (posts.length !== 1 || posts[0].status !== 200 || typeof receipt?.id !== 'string' || !/^[1-9]\d*$/.test(receipt.id) ||
        !receipt.is_author || receipt.author?.name !== account || receipt.is_delete !== false ||
        receipt.reply_comment_id !== '0' || receipt.content !== '<p>' + escaped + '</p>') throw new Error();
    const result = { url, commentId: receipt.id };
    if (receipt.reviewing || receipt.collapsed) return { ...result, status: 'pending-or-collapsed' };
    const check = await app.invoke('page_eval', { tabId, args: [url, text],
      expression: String((url, text) => location.href === url &&
        [...document.querySelectorAll('p')].some(p => p.innerText?.trim() === text && !p.closest('[contenteditable]')) &&
        !document.querySelector('div.public-DraftEditor-content')?.innerText.trim()) });
    if (!check.result) throw new Error();
    return { ...result, status: 'visible-to-account' };
  } catch {
    throw new Error(unknown);
  }
}

// The declaration can reset after preview. Read the live editor again on submit.
function inspectDraft() {
  const editor = document.querySelector('.PostEditor .public-DraftEditor-content');
  const title = document.querySelector('textarea[placeholder^="请输入标题"]')?.value;
  const account = document.querySelector('img[alt^="点击打开"][alt$="的主页"]')?.alt.slice(4, -3);
  const screen = document.body.innerText.replace(/\u200b/g, '');
  const settings = screen.slice(screen.lastIndexOf('\n添加封面\n'));
  const choices = name => settings.split('\n' + name + '\n')[1]?.trim().split('\n')[0];
  const button = [...document.querySelectorAll('button')].filter(b => b.innerText.trim() === '发布');
  const cover = document.querySelector('img[alt="封面图"]');
  const images = [...editor?.querySelectorAll('figure img') || []];
  const checks = [...document.querySelectorAll('input[type="checkbox"]')];
  if (!editor || !title || !account || button.length !== 1 || button[0].disabled ||
      !/· 草稿\n预览\n发布/.test(settings) || checks.length !== 1 || checks[0].checked ||
      choices('投稿至问题') !== '未选择' || !choices('创作声明') ||
      /草稿保存中|保存失败|图片上传中|上传失败/.test(screen) ||
      [...images, cover].filter(Boolean).some(i => !i.naturalWidth || !i.src.startsWith('https://'))) return null;
  const blocks = [...editor.querySelectorAll('[data-block]')].map(el => [el.tagName, el.innerText,
    [...el.querySelectorAll('[style]')].map(s => s.style.cssText)]);
  return {
    url: location.href, account, title, declaration: choices('创作声明'),
    topics: settings.split('\n文章话题\n')[1]?.split('\n定时发布')[0].split('\n').filter(s => s && s !== '添加话题'),
    cover: cover?.src.split('?')[0] || null, images: images.map(i => i.src.split('?')[0]),
    links: [...editor.querySelectorAll('a')].map(a => a.href), blocks,
    rewards: [...document.querySelectorAll('input[type="radio"]')].map(el => el.checked),
  };
}

async function readDraft(app, tabId) {
  const { result } = await app.invoke('page_eval', { tabId, expression: '(' + inspectDraft + ')()' });
  const id = result?.url?.match(/^https:\/\/zhuanlan\.zhihu\.com\/p\/([1-9]\d*)\/edit$/)?.[1];
  if (!id || !result.account || !result.title || !result.blocks?.some(([tag, s]) => tag !== 'FIGURE' && s.trim())) {
    throw new Error('Open a saved, unscheduled Zhihu draft and check account, images and settings.');
  }
  const revision = createHash('sha256').update(JSON.stringify(result)).digest('hex');
  const { url, title, account, declaration, topics, links, images, cover } = result;
  return { id, url, account, title, declaration, topics, linkCount: links.length,
    imageCount: images.length, hasCover: !!cover, revision };
}

export async function review(app, input) {
  return readDraft(app, tab(input, ['tabId']));
}

function inspectArticle() {
  const post = document.querySelector('article');
  const body = post?.querySelector('.Post-RichTextContainer');
  const button = label => [...post?.querySelectorAll('.ContentItem-actions button') || []]
    .find(b => b.ariaLabel?.startsWith(label) || b.innerText.includes(label));
  return {
    url: location.origin + location.pathname,
    title: post?.querySelector('h1')?.innerText.trim(),
    author: post?.querySelector('.AuthorInfo-name')?.innerText.replace(/\u200b/g, '').trim(),
    imageCount: body?.querySelectorAll('figure img').length,
    hasText: !!body?.innerText.trim(),
    votes: button('赞同')?.ariaLabel,
    saved: button('收藏')?.innerText.replace(/\u200b/g, ''),
    comments: button('条评论')?.innerText.replace(/\u200b/g, ''),
  };
}

export async function article(app, input) {
  const tabId = tab(input, ['tabId']);
  const { result } = await app.invoke('page_eval', { tabId, expression: '(' + inspectArticle + ')()' });
  const id = result?.url?.match(/^https:\/\/zhuanlan\.zhihu\.com\/p\/([1-9]\d*)$/)?.[1];
  if (!id || !result.title || !result.author || !result.hasText) {
    throw new Error('Open the article permalink, outside the preview or editor, and check access.');
  }
  const { url, title, author, imageCount } = result;
  return { id, url, title, author, imageCount, upvotes: exactCount(result.votes, /^赞同\s*(\d+)$/),
    favorites: exactCount(result.saved, /^(\d+)$/), comments: exactCount(result.comments, /^(\d+)\s*条评论$/) };
}

export async function publish(app, input) {
  const tabId = tab(input, ['tabId', 'account', 'url', 'revision']);
  const draft = await readDraft(app, tabId);
  if (draft.account !== input.account || draft.url !== input.url || draft.revision !== input.revision) {
    throw new Error('Zhihu account, article or revision changed. Review the draft again.');
  }
  const url = 'https://zhuanlan.zhihu.com/p/' + draft.id;
  try {
    const { action } = await app.invoke('page_click', { tabId, text: '发布', exact: true, role: 'button' });
    if (action?.stage === 'precondition') throw new Error();
    // The editor may acknowledge the click before the article replaces it.
    await app.invoke('page_wait', {
      tabId, selector: 'article .Post-RichTextContainer', state: 'attached', timeout: 15000,
    });
    const post = await article(app, { tabId });
    if (post.url === url && post.title === draft.title && post.author === draft.account) {
      return { url, status: 'visible-to-account' };
    }
  } catch {
    // A timeout may follow a successful post. Do not retry a public action.
  }
  throw new Error('Zhihu publication unconfirmed. Inspect the editor and article status before any retry.');
}
