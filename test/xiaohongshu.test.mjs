import test from 'node:test';
import assert from 'node:assert/strict';
import { plugin } from '../test-support/fake-host.mjs';

const profile = 'a'.repeat(24);
const id = 'b'.repeat(24);
const url = 'https://www.xiaohongshu.com/user/profile/' + profile;
const noteCard = {
  displayTitle: 'undefined "text"', noteId: id, user: { userId: profile },
  interactInfo: { likedCount: '1.2万' }, cover: { privateField: true },
};
const entry = { id, modelType: 'note', noteCard };
const signedIn = body => plugin(body, 200, true);
const userPageData = {
  result: { success: true, code: 0 },
  interactions: [{ type: 'fans', count: '10万+' }, { type: 'interaction', count: '0' }],
};
function page(state) {
  return '<meta property="og:url" content="' + url + '"><script>window.__INITIAL_STATE__=' +
    JSON.stringify({ ...state, extra: null }).replace('"extra":null', '"extra":undefined') + '</script>';
}

test('discovery excludes non-note cards and does not return raw sharing data', async () => {
  const api = plugin(page({ feed: { feeds: [entry, { modelType: 'other' }] } }));
  assert.deepEqual(await api.xiaohongshu({ operation: 'explore' }), {
    items: [{ id, title: noteCard.displayTitle, likes: '1.2万', authorUrl: url }],
  });
  assert.equal(api.calls[0].url, 'https://www.xiaohongshu.com/explore');
  await assert.rejects(plugin(page({})).xiaohongshu({ operation: 'explore' }), /unavailable/);
});

test('profile preserves rounded labels, strips query parameters and counts omissions', async () => {
  const other = { ...entry, noteCard: { ...noteCard, user: { userId: id } } };
  const wrong = { ...entry, id: 'c'.repeat(24) };
  const api = signedIn(page({ user: { userPageData, notes: [[entry, other, wrong], [entry]] } }));
  assert.deepEqual(await api.xiaohongshu({ operation: 'profile', profile: url + '?sample=value' }), {
    url, followers: '10万+', likesAndSaves: '0',
    notes: [{ id, title: noteCard.displayTitle, likes: '1.2万' }], omitted: 2,
  });
  assert.equal(api.calls[0].url, url);
  const missing = signedIn(page({ user: { userPageData } }));
  assert.equal((await missing.xiaohongshu({ operation: 'profile', profile })).notes, null);
});

test('profile fails on mismatched identities, denial and executable page data', async () => {
  const api = signedIn(page({ user: {} }));
  await assert.rejects(api.xiaohongshu({ operation: 'profile', profile: 'https://other.example/user/profile/' + profile }), /user ID/);
  assert.equal(api.calls.length, 0);
  await assert.rejects(api.xiaohongshu({ operation: 'profile', profile: id }), /Mismatched/);
  await assert.rejects(signedIn('<html>Login</html>').xiaohongshu({ operation: 'profile', profile }), /login/);
  await assert.rejects(api.xiaohongshu({ operation: 'profile', profile }), /unavailable/);
  const script = page({ user: {} }).replace('undefined', 'alert(1)');
  await assert.rejects(signedIn(script).xiaohongshu({ operation: 'profile', profile }), /format/);
});
