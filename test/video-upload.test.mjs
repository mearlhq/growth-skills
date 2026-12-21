import test from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import register from '../skills/growth-skills/scripts/main.mjs';

const input = { tabId: 12, account: 'Demo', filePath: '/tmp/demo.mp4' };

function editor(url, options = {}) {
  const calls = [];
  const handlers = {};
  const slot = { files: options.occupied ? [{}] : [], parentElement: { innerText: '上传视频' } };
  const uploads = [];
  const text = innerText => ({ innerText });
  const modal = {
    querySelectorAll: () => [{}],
    querySelector: s => s.includes('UserAvatar-Container-demo') || !!options.attached,
  };
  const row = { querySelector(s) {
    return text({ '.note-card__title': 'Test', '.note-card__time': '2026-01-01 12:00',
      '.note-card__tag': options.tag || '' }[s]);
  } };
  const document = {
    querySelectorAll: s => s === '.note-card' ? Array(options.rows ?? 1).fill(row) : [slot],
    querySelector(s) {
      if (s === '.name-box') return text('Demo');
      if (s === '.tab-item--active') return text(options.filter || '全部');
      if (s === '.bcc-upload-wrapper') return text('上传视频');
      if (s.includes('Profile_Link')) return { getAttribute: () => '/demo' };
      return s.includes('input') ? slot : modal;
    },
  };
  register({
    command(signature, handler) { handlers[signature.split(' ')[0]] = handler; },
    async invoke(action, data) {
      calls.push(action);
      if (action === 'send_request') {
        assert.equal(data.url, 'https://api.bilibili.com/x/web-interface/nav');
        assert.equal(data.withCookies, true);
        return { status: 200, body: { code: 0, data: { isLogin: true, uname: 'Demo' } } };
      }
      if (action === 'page_eval') {
        const fn = runInNewContext(data.expression, { document, location: new URL(url) });
        return { result: fn(...data.args) };
      }
      assert.equal(action, 'page_upload');
      uploads.push(data);
      if (options.timeout) throw new Error('timeout');
      return { action: { success: !options.denied } };
    },
  });
  return { ...handlers, calls, uploads };
}

const sites = [
  ['twitter', 'https://x.com/compose/post', '@demo'],
  ['bilibili', 'https://member.bilibili.com/platform/upload/video/frame', 'Demo'],
  ['xiaohongshu', 'https://creator.xiaohongshu.com/publish/publish', 'Demo'],
];

for (const [key, url, account] of sites) {
  const command = key + ' upload';
  const data = { operation: 'upload', ...input, account };
  test(command + ' relays one local MP4 through Mearl without publishing', async () => {
    const host = editor(url);
    assert.deepEqual(await host[key](data), { tabId: 12, status: 'file-selected', published: false });
    assert.deepEqual(host.calls, [...(key === 'bilibili' ? ['send_request'] : []), 'page_eval', 'page_upload']);
    const [upload] = host.uploads;
    assert.equal(upload.tabId, data.tabId);
    assert.deepEqual(upload.files, [{ filePath: data.filePath }]);
    assert.ok(!('filePaths' in upload));
  });
  test(command + ' refuses stale targets, other accounts and ambiguous uploads', async () => {
    for (const [host, values] of [
      [editor(url), { ...data, account: 'Other' }], [editor('https://example.org'), data],
      [editor(url, { occupied: true }), data], [editor(url), { ...data, publish: true }],
      [editor(url), { ...data, filePath: 'demo.mp4' }],
    ]) {
      await assert.rejects(host[key](values), /account/);
      assert.ok(!host.calls.includes('page_upload'));
    }
    for (const opts of [{ denied: true }, { timeout: true }]) {
      const host = editor(url, opts);
      await assert.rejects(host[key](data), /not confirmed/);
      assert.equal(host.calls.filter(v => v === 'page_upload').length, 1);
    }
  });
}

test('twitter upload refuses intent resets and previously attached media', async () => {
  for (const host of [editor('https://x.com/intent/post'), editor(sites[0][1], { attached: true })]) {
    await assert.rejects(host.twitter({ operation: 'upload', ...input, account: '@demo' }), /editor/);
    assert.deepEqual(host.calls, ['page_eval']);
  }
});

test('twitter upload also stages 1-4 local images without publishing', async () => {
  const host = editor(sites[0][1]);
  assert.deepEqual(
    await host.twitter({ operation: 'upload', tabId: 12, account: '@demo', filePaths: ['/tmp/a.jpg', '/tmp/b.png'] }),
    { tabId: 12, status: 'file-selected', fileCount: 2, published: false },
  );
  assert.deepEqual(host.uploads[0].files, [{ filePath: '/tmp/a.jpg' }, { filePath: '/tmp/b.png' }]);

  const single = editor(sites[0][1]);
  assert.deepEqual(
    await single.twitter({ operation: 'upload', tabId: 12, account: '@demo', filePath: '/tmp/cover.webp' }),
    { tabId: 12, status: 'file-selected', fileCount: 1, published: false },
  );

  await assert.rejects(
    editor(sites[0][1]).twitter({ operation: 'upload', tabId: 12, account: '@demo', filePaths: ['/tmp/1.jpg', '/tmp/2.jpg', '/tmp/3.jpg', '/tmp/4.jpg', '/tmp/5.jpg'] }),
    /1-4 image/,
  );
});

test('xiaohongshu status requires a unique visible note and explicit publication evidence', async () => {
  const status = (options, extra) => {
    const host = editor('https://creator.xiaohongshu.com/new/note-manager', options);
    return host.xiaohongshu({ operation: 'status', tabId: 1, title: 'Test', time: '2026-01-01 12:00', account: 'Demo', ...extra });
  };
  for (const [opts, expected] of [[{}, 'unknown'], [{ tag: '审核中' }, 'pending'], [{ tag: '未通过' }, 'rejected'],
    [{ filter: '已发布' }, 'published'], [{ filter: '已发布', tag: '审核中' }, 'pending']]) {
    assert.deepEqual(await status(opts), { status: expected });
  }
  await assert.rejects(status({ rows: 2 }), /dashboard/);
  await assert.rejects(status({}, { time: '2026-01-01 12:01' }), /dashboard/);
  await assert.rejects(status({}, { account: 'Other' }), /dashboard/);
});
