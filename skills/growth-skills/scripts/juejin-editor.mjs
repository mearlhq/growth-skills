import { createHash } from 'node:crypto';

const api = 'https://api.juejin.cn/';
const content = 'content_api/v1/';

function fields(input, allowed) {
  if (!input || typeof input !== 'object' || Array.isArray(input) ||
      Object.keys(input).some(key => !allowed.includes(key))) {
    throw new Error('Unexpected Juejin input fields.');
  }
}

function id(value) {
  if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value)) {
    throw new Error('Use a positive decimal string for each Juejin ID.');
  }
  return value;
}

function text(value, label) {
  if (typeof value !== 'string' || !value.trim()) throw new Error('Missing ' + label + '.');
  return value;
}

async function request(app, path, body, withCookies = true) {
  const response = await app.invoke('send_request', {
    url: api + path, withCookies, responseType: 'auto',
    ...(body === undefined ? { method: 'GET' } : { method: 'POST', body }),
  });
  if (response.status !== 200) throw new Error('Juejin request failed (HTTP ' + response.status + ').');
  if (response.body?.err_no !== 0 || response.body.data == null) {
    throw new Error('Juejin refused the request or returned unexpected data. Check access and login.');
  }
  return response.body;
}

export async function options(app, input) {
  fields(input, ['keyword']);
  const key_word = text(input.keyword, 'tag keyword').trim();
  const categories = await request(app, 'tag_api/v1/query_category_briefs', undefined, false);
  const tags = await request(app, 'tag_api/v1/query_tag_list', { key_word, cursor: '0', limit: 20 }, false);
  if (!Array.isArray(categories.data) || !Array.isArray(tags.data)) throw new Error('Invalid Juejin taxonomy.');
  return {
    categories: categories.data.map(row => ({ id: id(row.category_id), name: text(row.category_name, 'category') })),
    tags: tags.data.map(({ tag }) => ({ id: id(tag?.tag_id), name: text(tag.tag_name, 'tag') })),
  };
}

export async function account(app, input) {
  fields(input, []);
  const { data } = await request(app, 'user_api/v1/user/get');
  return { account: id(data.user_id), name: text(data.user_name, 'author') };
}

async function verifyAccount(app, expected) {
  id(expected);
  if ((await account(app, {})).account !== expected) throw new Error('The signed-in Juejin account changed.');
}

function article(input) {
  const { title, markdown, summary, categoryId, tagIds } = input;
  if (!Array.isArray(tagIds) || tagIds.length < 1 || tagIds.length > 3 || new Set(tagIds).size !== tagIds.length) {
    throw new Error('Choose one to three distinct Juejin tags.');
  }
  return {
    title: text(title, 'title').trim(), markdown: text(markdown, 'Markdown body'),
    summary: text(summary, 'summary').trim(), categoryId: id(categoryId), tagIds: tagIds.map(id),
  };
}

const articleFields = ['title', 'markdown', 'summary', 'categoryId', 'tagIds'];

export function preview(input) {
  fields(input, articleFields);
  return { status: 'preview', ...article(input) };
}

function contents(draft) {
  return {
    title: draft.title, markdown: draft.mark_content, summary: draft.brief_content,
    categoryId: draft.category_id, tagIds: draft.tag_ids,
  };
}

async function detail(app, accountId, draftId) {
  const result = await request(app, content + 'article_draft/detail', { draft_id: draftId });
  const draft = result.data.article_draft;
  if (draft?.id !== draftId || draft.user_id !== accountId || typeof draft.article_id !== 'string' ||
      !/^(?:0|[1-9]\d*)?$/.test(draft.article_id)) {
    throw new Error('Juejin returned a different author, draft or unknown publication state.');
  }
  return draft;
}

function revision(draft) {
  const snapshot = {
    ...contents(draft), id: draft.id, account: draft.user_id, modified: draft.mtime,
    cover: draft.cover_image, link: draft.link_url, themes: draft.theme_ids,
    editType: draft.edit_type, originalType: draft.original_type, original: draft.is_original,
    articleId: draft.article_id, status: draft.status,
  };
  return createHash('sha256').update(JSON.stringify(snapshot)).digest('hex');
}

function unpublished(draft) {
  return draft.article_id === '0' || draft.article_id === '';
}

export async function review(app, input) {
  fields(input, ['account', 'draftId']);
  const draftId = id(input.draftId);
  await verifyAccount(app, input.account);
  const draft = await detail(app, input.account, draftId);
  return {
    account: input.account, draftId, ...contents(draft), cover: draft.cover_image, link: draft.link_url,
    themeIds: draft.theme_ids, isOriginal: draft.is_original,
    articleId: unpublished(draft) ? null : draft.article_id, revision: revision(draft),
  };
}

// Refuse to create a second copy if an earlier request may already have saved it.
async function checkTitle(app, title) {
  const seen = new Set();
  let total;
  do {
    const offset = seen.size;
    const page = await request(app, content + 'article_draft/list_by_user', { page_size: 20, offset });
    total ??= page.count;
    if (!Array.isArray(page.data) || !Number.isSafeInteger(total) || total < 0 ||
        page.count !== total || offset + page.data.length > total || (!page.data.length && offset < total)) {
      throw new Error('Could not verify the complete draft list. No draft created.');
    }
    for (const row of page.data) {
      const draft = row?.article_draft ?? row;
      if (typeof draft?.title !== 'string' || seen.has(draft.id)) throw new Error('Cannot check existing Juejin drafts.');
      if (draft.title.trim() === title) throw new Error('A draft with this title exists. Review it before creating another.');
      seen.add(id(draft.id));
    }
  } while (seen.size < total);
}

async function submitOnce(action, verify) {
  try {
    return await verify();
  } catch {
    throw new Error('Juejin ' + action + ' not confirmed. Check the creator dashboard before any retry.');
  }
}

export async function create(app, input) {
  fields(input, [...articleFields, 'account']);
  const doc = article(input);
  await verifyAccount(app, input.account);
  await checkTitle(app, doc.title);
  await verifyAccount(app, input.account);
  return submitOnce('draft creation', async () => {
    const { data } = await request(app, content + 'article_draft/create', {
      title: doc.title, mark_content: doc.markdown, brief_content: doc.summary,
      category_id: doc.categoryId, tag_ids: doc.tagIds, edit_type: 10,
      cover_image: '', link_url: '', theme_ids: [],
    });
    const draftId = id(data.id);
    const saved = await detail(app, input.account, draftId);
    if (!unpublished(saved) || JSON.stringify(contents(saved)) !== JSON.stringify(doc)) {
      throw new Error('Saved draft does not match.');
    }
    return { status: 'draft', account: input.account, draftId, title: doc.title };
  });
}

export async function publish(app, input) {
  fields(input, ['account', 'draftId', 'revision']);
  const draftId = id(input.draftId);
  if (typeof input.revision !== 'string' || !/^[a-f0-9]{64}$/.test(input.revision)) {
    throw new Error('Use the revision from juejin-review.');
  }
  await verifyAccount(app, input.account);
  const draft = await detail(app, input.account, draftId);
  if (!unpublished(draft)) throw new Error('This draft is already linked to an article. Refusing to republish.');
  if (revision(draft) !== input.revision) throw new Error('Draft changed. Review the new revision.');
  if (draft.edit_type !== 10) throw new Error('Only Markdown drafts are supported.');
  article(contents(draft));
  await verifyAccount(app, input.account);
  return submitOnce('publication', async () => {
    const { data } = await request(app, content + 'article/publish', {
      draft_id: draftId, sync_to_org: false, column_ids: [], theme_ids: [],
    });
    const articleId = id(data.article_id);
    const linked = await detail(app, input.account, draftId);
    if (linked.article_id !== articleId || JSON.stringify(contents(linked)) !== JSON.stringify(contents(draft))) {
      throw new Error('Publication link or content could not be verified.');
    }
    return { status: 'submitted', articleId, url: 'https://juejin.cn/post/' + articleId };
  });
}
