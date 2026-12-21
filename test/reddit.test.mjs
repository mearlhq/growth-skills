import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import register from '../skills/growth-skills/scripts/main.mjs';

function redditHost(options = {}) {
  const api = {};
  const calls = [];
  register({
    command(signature, handler) { api[signature.split(' ')[0]] = handler; },
    async invoke(action, args) {
      calls.push({ action, args });
      if (action === 'send_request') {
        if (args.url === 'https://www.reddit.com/api/me.json') {
          return {
            status: 200,
            body: {
              data: {
                name: options.signedIn ?? 'ExampleUser',
                modhash: options.modhash === undefined ? 'mh_test_token' : options.modhash,
              },
            },
          };
        }
        if (args.url.endsWith('/about/rules.json')) {
          return { status: options.rulesStatus ?? 200, body: options.rulesBody ?? { rules: [] } };
        }
        if (args.url.endsWith('/api/link_flair_v2.json')) {
          return { status: options.flairsStatus ?? 200, body: options.flairsBody ?? [] };
        }
        if (args.url === 'https://www.reddit.com/api/submit') {
          return { status: options.submitStatus ?? 200, body: options.submitBody };
        }
        if (args.url === 'https://www.reddit.com/api/comment') {
          return { status: options.commentStatus ?? 200, body: options.commentBody };
        }
        if (options.httpStatus && options.httpStatus !== 200) {
          return { status: options.httpStatus, body: options.body ?? 'error' };
        }
        return { status: 200, body: options.body };
      }
      if (action === 'page_eval') {
        if (args.args) {
          return { result: { ok: !options.attachFail, mode: options.mode ?? 'edit' } };
        }
        return { result: options.composer ?? { ok: true, mode: options.mode ?? 'edit' } };
      }
      throw new Error('unexpected ' + action);
    },
  });
  return { ...api, calls };
}

test('reddit post parses post ID or URL, deduplicates embedded images and preserves removal state', async () => {
  const host = redditHost({
    body: [{
      data: {
        children: [{
          data: {
            id: '1ynq88k',
            subreddit: 'mcp',
            permalink: '/r/mcp/comments/1ynq88k/demo_post/',
            title: 'Demo Post',
            author: 'ExampleUser',
            link_flair_text: 'showcase',
            score: 12,
            upvote_ratio: 0.92,
            num_comments: 4,
            is_self: true,
            selftext: 'Hello\n\nhttps://preview.redd.it/abc123.jpeg?width=1344\n',
            media_metadata: { abc123: { e: 'Image', m: 'image/jpeg' } },
            removed_by_category: null,
          },
        }],
      },
    }],
  });
  const res = await host.reddit({ operation: 'post', post: 'https://www.reddit.com/r/mcp/comments/1ynq88k/demo_post/?utm_source=share' });
  assert.deepEqual(res, {
    id: '1ynq88k',
    subreddit: 'mcp',
    url: 'https://www.reddit.com/r/mcp/comments/1ynq88k/demo_post/',
    title: 'Demo Post',
    author: 'ExampleUser',
    flair: 'showcase',
    score: 12,
    upvoteRatio: 0.92,
    comments: 4,
    isSelf: true,
    imageCount: 1,
    removedByCategory: null,
  });
  assert.equal(host.calls[0].args.withCookies, true);
});

test('reddit post rejects bad input, non-JSON challenge pages and mismatched subreddits', async () => {
  const htmlHost = redditHost({ body: '<!doctype html><html>blocked</html>' });
  await assert.rejects(htmlHost.reddit({ operation: 'post', post: '1ynq88k' }), /non-JSON/);
  await assert.rejects(htmlHost.reddit({ operation: 'post', post: 'not a post' }), /post ID or post URL/);

  const mismatch = redditHost({
    body: [{ data: { children: [{ data: { id: '1ynq88k', subreddit: 'other' } }] } }],
  });
  await assert.rejects(
    mismatch.reddit({ operation: 'post', post: 'https://www.reddit.com/r/mcp/comments/1ynq88k/' }),
    /subreddit/,
  );
});

test('reddit submitted lists recent posts and validates username and limit', async () => {
  const host = redditHost({
    body: {
      data: {
        children: [{
          data: {
            id: '1ynq8zv',
            subreddit: 'userscripts',
            permalink: '/r/userscripts/comments/1ynq8zv/demo/',
            title: 'Userscript Demo',
            link_flair_text: '',
            score: 5,
            num_comments: 1,
            removed_by_category: 'moderator',
          },
        }],
      },
    },
  });
  const res = await host.reddit({ operation: 'submitted', user: 'u/ExampleUser', limit: 3 });
  assert.deepEqual(res, {
    user: 'ExampleUser',
    count: 1,
    posts: [{
      id: '1ynq8zv',
      subreddit: 'userscripts',
      url: 'https://www.reddit.com/r/userscripts/comments/1ynq8zv/demo/',
      title: 'Userscript Demo',
      flair: null,
      score: 5,
      comments: 1,
      removedByCategory: 'moderator',
    }],
  });
  await assert.rejects(host.reddit({ operation: 'submitted', user: 'ExampleUser', limit: 50 }), /between 1 and 25/);
});

test('reddit upload checks account and composer and stages a local image without publishing', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'growth-reddit-'));
  const img = join(dir, 'diagram.jpg');
  await writeFile(img, Buffer.from([0xff, 0xd8, 0xff, 0xd9]));
  try {
    const host = redditHost({ signedIn: 'ExampleUser', mode: 'edit' });
    const res = await host.reddit({ operation: 'upload', tabId: 42, account: 'u/ExampleUser', filePath: img });
    assert.deepEqual(res, { tabId: 42, mode: 'edit', status: 'file-selected', published: false });
    assert.deepEqual(host.calls.map(c => c.action), ['send_request', 'page_eval', 'page_eval']);

    const wrongUser = redditHost({ signedIn: 'OtherUser' });
    await assert.rejects(
      wrongUser.reddit({ operation: 'upload', tabId: 42, account: 'ExampleUser', filePath: img }),
      /signed-in Reddit account/,
    );

    const noComposer = redditHost({ signedIn: 'ExampleUser', composer: { ok: false, reason: 'rich-text' } });
    await assert.rejects(
      noComposer.reddit({ operation: 'upload', tabId: 42, account: 'ExampleUser', filePath: img }),
      /Rich Text/,
    );

    await assert.rejects(
      host.reddit({ operation: 'upload', tabId: 42, account: 'ExampleUser', filePath: '/tmp/clip.mp4' }),
      /JPG, PNG, WEBP or GIF/,
    );
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('reddit subreddit reads rules and flairs and degrades gracefully when flairs are restricted', async () => {
  const host = redditHost({
    rulesBody: {
      rules: [
        { short_name: 'All posts should be about Chrome Extensions', kind: 'all', description: 'Stay on topic.' },
      ],
    },
    flairsBody: [
      { id: 'flair-1', text: 'Self Promotion', mod_only: false, text_editable: false },
    ],
  });
  const res = await host.reddit({ operation: 'subreddit', subreddit: 'https://www.reddit.com/r/chrome_extensions/submit' });
  assert.deepEqual(res, {
    subreddit: 'chrome_extensions',
    rules: [
      { shortName: 'All posts should be about Chrome Extensions', kind: 'all', description: 'Stay on topic.' },
    ],
    flairs: [
      { id: 'flair-1', text: 'Self Promotion', modOnly: false, editable: false },
    ],
  });

  const restricted = redditHost({
    rulesBody: { rules: [] },
    flairsStatus: 403,
    flairsBody: { message: 'Forbidden' },
  });
  const resRestricted = await restricted.reddit({ operation: 'subreddit', subreddit: 'r/userscripts' });
  assert.deepEqual(resRestricted, { subreddit: 'userscripts', rules: [], flairs: [] });

  await assert.rejects(host.reddit({ operation: 'subreddit', subreddit: 'not valid!' }), /valid subreddit/);
});

test('reddit submit verifies account and modhash and posts via /api/submit', async () => {
  const host = redditHost({
    signedIn: 'ExampleUser',
    modhash: 'mh_12345',
    submitBody: {
      json: {
        errors: [],
        data: {
          id: '1yp4kx5',
          name: 't3_1yp4kx5',
          url: 'https://www.reddit.com/r/chrome_extensions/comments/1yp4kx5/demo/',
        },
      },
    },
  });
  const res = await host.reddit({
    operation: 'submit',
    account: 'u/ExampleUser',
    subreddit: 'r/chrome_extensions',
    title: 'Demo MV3 Extension',
    text: 'Body markdown with `@match`',
    flairId: 'flair-1',
  });
  assert.deepEqual(res, {
    id: '1yp4kx5',
    name: 't3_1yp4kx5',
    subreddit: 'chrome_extensions',
    account: 'ExampleUser',
    kind: 'self',
    url: 'https://www.reddit.com/r/chrome_extensions/comments/1yp4kx5/demo/',
    published: true,
  });

  const submitCall = host.calls.find(c => c.args.url === 'https://www.reddit.com/api/submit');
  assert.equal(submitCall.args.method, 'POST');
  assert.equal(submitCall.args.withCookies, true);
  assert.equal(submitCall.args.headers['X-Modhash'], 'mh_12345');
  const params = new URLSearchParams(submitCall.args.body);
  assert.equal(params.get('sr'), 'chrome_extensions');
  assert.equal(params.get('kind'), 'self');
  assert.equal(params.get('flair_id'), 'flair-1');
  assert.equal(params.get('uh'), 'mh_12345');
  assert.equal(params.get('text'), 'Body markdown with `@match`');

  const apiErr = redditHost({
    signedIn: 'ExampleUser',
    submitBody: { json: { errors: [['FLAIR_REQUIRED', 'Your post must contain post flair', 'flair_id']] } },
  });
  await assert.rejects(
    apiErr.reddit({ operation: 'submit', account: 'ExampleUser', subreddit: 'chrome_extensions', title: 'Demo' }),
    /FLAIR_REQUIRED/,
  );

  const wrongUser = redditHost({ signedIn: 'OtherUser' });
  await assert.rejects(
    wrongUser.reddit({ operation: 'submit', account: 'ExampleUser', subreddit: 'chrome_extensions', title: 'Demo' }),
    /signed-in Reddit account/,
  );

  const noModhash = redditHost({ signedIn: 'ExampleUser', modhash: '' });
  await assert.rejects(
    noModhash.reddit({ operation: 'submit', account: 'ExampleUser', subreddit: 'chrome_extensions', title: 'Demo' }),
    /modhash/,
  );

  await assert.rejects(
    host.reddit({ operation: 'submit', account: 'ExampleUser', subreddit: 'chrome_extensions', title: 'Demo', text: 'a', url: 'https://example.com' }),
    /not both/,
  );
});

test('reddit comment parses parent ID or URL, verifies account and replies via /api/comment', async () => {
  const host = redditHost({
    signedIn: 'ExampleUser',
    modhash: 'mh_reply_1',
    commentBody: {
      json: {
        errors: [],
        data: {
          things: [{
            data: {
              id: 'reply123',
              name: 't1_reply123',
              permalink: '/r/userscripts/comments/1ynq8zv/demo/reply123/',
            },
          }],
        },
      },
    },
  });
  const res = await host.reddit({
    operation: 'comment',
    account: 'ExampleUser',
    parent: 'https://www.reddit.com/r/userscripts/comments/1ynq8zv/comment/19ud3jvkut6bo/?screen_view_count=2',
    text: 'Thanks for flagging!',
  });
  assert.deepEqual(res, {
    id: 'reply123',
    name: 't1_reply123',
    parent: 't1_19ud3jvkut6bo',
    account: 'ExampleUser',
    url: 'https://www.reddit.com/r/userscripts/comments/1ynq8zv/demo/reply123/',
    published: true,
  });

  const call = host.calls.find(c => c.args.url === 'https://www.reddit.com/api/comment');
  assert.equal(call.args.method, 'POST');
  assert.equal(call.args.headers['X-Modhash'], 'mh_reply_1');
  const params = new URLSearchParams(call.args.body);
  assert.equal(params.get('thing_id'), 't1_19ud3jvkut6bo');
  assert.equal(params.get('text'), 'Thanks for flagging!');
  assert.equal(params.get('uh'), 'mh_reply_1');

  const apiErr = redditHost({
    signedIn: 'ExampleUser',
    commentBody: { json: { errors: [['RATELIMIT', 'Take a break for 5 minutes', 'ratelimit']] } },
  });
  await assert.rejects(
    apiErr.reddit({ operation: 'comment', account: 'ExampleUser', parent: 't1_19ud3jvkut6bo', text: 'hi' }),
    /RATELIMIT/,
  );

  await assert.rejects(
    host.reddit({ operation: 'comment', account: 'ExampleUser', parent: 'invalid', text: 'hi' }),
    /valid Reddit parent/,
  );
});
