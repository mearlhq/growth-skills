import test from 'node:test';
import assert from 'node:assert/strict';
import register from '../skills/growth-skills/scripts/main.mjs';

const doc = {
  title: 'Release notes', markdown: '# Release\n\nA preview.', summary: 'Short overview',
  categoryId: '10', tagIds: ['12'],
};
const target = { account: '20', draftId: '100' };
const existing = {
  id: target.draftId, user_id: target.account, article_id: '0', title: doc.title,
  mark_content: doc.markdown, brief_content: doc.summary, category_id: doc.categoryId,
  tag_ids: doc.tagIds, edit_type: 10, mtime: '1',
};
const createInput = { ...doc, account: target.account };

function fixture(overrides = {}) {
  const commands = {};
  const requests = [];
  let draft = { ...existing };
  const routes = {
    'user/get': () => ({ data: { user_id: '20', user_name: 'Example' } }),
    'article_draft/list_by_user': () => ({ data: [], count: 0 }),
    'article_draft/create': () => ({ data: { id: target.draftId } }),
    'article_draft/detail': () => ({ data: { article_draft: draft } }),
    'article/publish': () => {
      draft = { ...draft, article_id: '123' };
      return { data: { article_id: '123' } };
    },
    ...overrides,
  };
  register({
    command(signature, handler) { commands[signature.split(' ')[0]] = handler; },
    async invoke(action, payload) {
      assert.equal(action, 'send_request');
      const url = new URL(payload.url);
      assert.equal(url.origin, 'https://api.juejin.cn');
      const path = url.pathname.split('/').slice(3).join('/');
      assert.equal(payload.withCookies, !url.pathname.startsWith('/tag_api/'));
      assert.equal(payload.method, ['user/get', 'query_category_briefs'].includes(path) ? 'GET' : 'POST');
      requests.push({ path, body: payload.body });
      assert.ok(Object.hasOwn(routes, path), 'unexpected request ' + path);
      return { status: 200, body: { err_no: 0, ...routes[path](payload.body) } };
    },
  });
  return {
    run: (name, input) => commands.juejin({ operation: name, ...input }),
    writes: () => requests.filter(row => ['article_draft/create', 'article/publish'].includes(row.path)),
    edit(changes) { draft = { ...draft, ...changes }; },
    requests,
  };
}

test('preview is offline and does not accept a publication option', () => {
  const api = fixture();
  assert.deepEqual(api.run('preview', doc), { status: 'preview', ...doc });
  assert.throws(() => api.run('preview', { ...doc, publish: true }), /Unexpected/);
  assert.throws(() => api.run('preview', { ...doc, tagIds: ['12', '12'] }), /distinct/);
  assert.equal(api.requests.length, 0);
});

test('options return public category and tag names', async () => {
  const api = fixture({
    query_category_briefs: () => ({ data: [{ category_id: '10', category_name: 'Tools' }] }),
    query_tag_list: () => ({ data: [{ tag: { tag_id: '12', tag_name: 'CLI' } }] }),
  });
  assert.deepEqual(await api.run('options', { keyword: 'CLI' }), {
    categories: [{ id: '10', name: 'Tools' }], tags: [{ id: '12', name: 'CLI' }],
  });
});

test('mock draft creation reads back the exact Markdown and never publishes', async () => {
  const api = fixture();
  const saved = await api.run('draft', createInput);
  assert.deepEqual(saved, { status: 'draft', ...target, title: doc.title });
  assert.equal(api.writes().length, 1);
  assert.equal(api.writes()[0].path, 'article_draft/create');
  assert.equal(api.writes()[0].body.mark_content, doc.markdown);
  assert.equal(api.requests.at(-1).path, 'article_draft/detail');
  assert.deepEqual(api.requests.at(-1).body, { draft_id: target.draftId });
});

test('mock publication verifies the same author, revision and linked result', async () => {
  const api = fixture();
  const review = await api.run('review', target);
  assert.equal(review.markdown, doc.markdown);
  assert.equal(review.articleId, null);
  const input = { ...target, revision: review.revision };
  assert.deepEqual(await api.run('publish', input), {
    status: 'submitted', articleId: '123', url: 'https://juejin.cn/post/123',
  });
  await assert.rejects(api.run('publish', input), /already linked/);
  assert.deepEqual(api.writes(), [{
    path: 'article/publish',
    body: { draft_id: '100', sync_to_org: false, column_ids: [], theme_ids: [] },
  }]);
});

test('block changed accounts, duplicate draft titles and incomplete lists before writing', async () => {
  let call = 0;
  const switched = fixture({ 'user/get': () => ({ data: { user_id: ++call === 1 ? '20' : '21', user_name: 'Example' } }) });
  await assert.rejects(switched.run('draft', createInput), /account changed/);
  assert.equal(switched.writes().length, 0);
  for (const list of [
    ({ offset }) => ({ data: [offset ? existing : { id: '101', title: 'Other' }], count: 2 }),
    () => ({ data: [], count: 1 }),
    () => ({ data: [{ id: '55', title: 'Other' }], count: 2 }),
  ]) {
    const api = fixture({ 'article_draft/list_by_user': list });
    await assert.rejects(api.run('draft', createInput), /draft/i);
    assert.equal(api.writes().length, 0);
  }
});

test('edited, foreign and linked drafts cannot be submitted', async () => {
  for (const change of [{ mark_content: 'changed' }, { user_id: '11' }, { id: '19' },
    { article_id: '999' }, { article_id: undefined }, { cover_image: 'changed' }]) {
    const api = fixture();
    const { revision } = await api.run('review', target);
    api.edit(change);
    await assert.rejects(api.run('publish', { ...target, revision }));
    assert.equal(api.writes().length, 0);
  }
});

test('ambiguous write responses and failed readback never cause a second submission', async () => {
  for (const action of ['draft', 'publish']) {
    for (const response of [
      () => { throw new Error('private response'); },
      () => ({ err_no: 1, err_msg: 'private response' }),
      () => ({ data: {} }),
      () => ({ data: { id: '101', article_id: '456' } }),
    ]) {
      const api = fixture({ [action === 'draft' ? 'article_draft/create' : 'article/publish']: response });
      const { revision } = await api.run('review', target);
      await assert.rejects(api.run(action, action === 'draft' ? createInput : { ...target, revision }), /not confirmed/);
      assert.equal(api.writes().length, 1);
    }
  }
});
