import test from 'node:test';
import assert from 'node:assert/strict';
import register from '../skills/growth-skills/scripts/main.mjs';
import { computeAwne, computeCoverCrop, countText, encodeForm, normalizeEditorHtml } from '../skills/growth-skills/scripts/smzdm.mjs';

function plugin(invoke) {
  const commands = {};
  register({
    command(signature, handler) {
      const [name] = signature.split(' ');
      commands[name] = handler;
    },
    invoke,
  });
  return commands;
}

function makeDraft(overrides = {}) {
  return {
    article_id: 'abc12345',
    article_hash_id: 'abc12345',
    article_title: '',
    article_content: '',
    anonymous: 0,
    series_id: 0,
    series_order_id: 0,
    series_title: '',
    first_publish: 0,
    remark: '',
    create_state_type: 0,
    ai_state_type: 0,
    submit_time: '0000-00-00 00:00:00',
    publishtime: '0000-00-00 00:00:00',
    square_pic_url: '',
    group_id: '',
    article_image: { pic_width: 0, pic_height: 0, pic_url: '' },
    topic_list: [],
    tag_list: [],
    ...overrides,
  };
}

test('smzdm helpers encode nested form values, count text, normalize images, crop cover, and compute awne', () => {
  assert.equal(countText('<p>你好 <strong>世界</strong></p>'), 4);
  assert.match(computeAwne('1234567890', 100), /^[A-Za-z0-9+/]+={0,2}$/);
  assert.equal(
    normalizeEditorHtml('<p>A</p><p><img src="https://am.zdmimg.com/1.jpg"></p><p>B</p>'),
    '<p>A</p><img src="https://am.zdmimg.com/1.jpg"><p>B</p>',
  );
  assert.deepEqual(computeCoverCrop(1344, 756), {
    x: 168, y: 0, width: 1008, height: 756, originalWidth: 1344, originalHeight: 756,
  });
  assert.equal(
    encodeForm({ a: 1, list: [{ topic_id: '659075', article_title: '开源' }] }),
    'a=1&list%5B0%5D%5Btopic_id%5D=659075&list%5B0%5D%5Barticle_title%5D=%E5%BC%80%E6%BA%90',
  );
});

test('smzdm account and topics return concise authenticated data', async () => {
  const api = plugin(async (action, input) => {
    assert.equal(action, 'send_request');
    if (input.url === 'https://zhiyou.smzdm.com/user/info/jsonp_get_current') {
      return { status: 200, body: { smzdm_id: '1234567890', nickname: 'DemoUser' } };
    }
    if (input.url === 'https://post.smzdm.com/api/editor/topics/search') {
      assert.match(input.body, /editor_from=long_article/);
      return {
        status: 200,
        body: {
          error_code: 0,
          error_msg: '',
          data: {
            rows: [
              { topic_id: 659075, article_title: '开源软件', tag_type: 'tag', article_main_scence_expose: '69万次围观' },
              { id: 490485, article_title: '开源', tag_type: 'brand' },
            ],
          },
        },
      };
    }
    throw new Error('Unexpected URL: ' + input.url);
  });

  assert.deepEqual(await api.smzdm({ operation: 'account' }), { account: '1234567890', nickname: 'DemoUser' });
  assert.deepEqual(await api.smzdm({ operation: 'topics', args: ['开源', 'abc12345'] }), {
    keyword: '开源',
    topics: [{ topicId: '659075', title: '开源软件', expose: '69万次围观' }],
  });
});

test('smzdm upload supports online URLs and local files', async () => {
  const api = plugin(async (action, input) => {
    assert.equal(action, 'send_request');
    if (input.url === 'https://post.smzdm.com/ajax_upload_all_online_img') {
      return {
        status: 200,
        body: {
          error_code: 0,
          error_msg: '上传成功',
          data: { pic_url: '//am.zdmimg.com/202612/26/demo.jpg_e1080.jpg', insert_id: 12345 },
        },
      };
    }
    if (input.url === 'https://post.smzdm.com/api/images/upload/local') {
      assert.equal(input.formData.article_id, 'abc12345');
      assert.equal(input.files[0].fieldName, 'imgFile');
      assert.equal(input.files[0].filePath, '/tmp/cover.jpg');
      return {
        status: 200,
        body: {
          error_code: 0,
          error_msg: '上传成功',
          data: { url: 'https://am.zdmimg.com/202612/26/local.jpg_e1080.jpg', id: 67890 },
        },
      };
    }
    throw new Error('Unexpected URL: ' + input.url);
  });

  assert.deepEqual(
    await api.smzdm({ operation: 'upload', articleId: 'https://post.smzdm.com/edit/abc12345', imageUrl: 'https://example.org/a.jpg' }),
    {
      articleId: 'abc12345',
      imageUrl: 'https://example.org/a.jpg',
      picUrl: 'https://am.zdmimg.com/202612/26/demo.jpg_e1080.jpg',
      insertId: '12345',
    },
  );
  assert.deepEqual(
    await api.smzdm({ operation: 'upload', articleId: 'abc12345', filePath: '/tmp/cover.jpg' }),
    {
      articleId: 'abc12345',
      filePath: '/tmp/cover.jpg',
      picUrl: 'https://am.zdmimg.com/202612/26/local.jpg_e1080.jpg',
      insertId: '67890',
    },
  );
  await assert.rejects(
    () => api.smzdm({ operation: 'upload', articleId: 'abc12345', imageUrl: 'https://a.com/1.jpg', filePath: '/tmp/1.jpg' }),
    /exactly one/,
  );
});

test('smzdm save and publish verify account, csrf token, revision, and cover', async () => {
  let state = makeDraft();
  const submitTypes = [];
  const api = plugin(async (action, input) => {
    assert.equal(action, 'send_request');
    if (input.url === 'https://zhiyou.smzdm.com/user/info/jsonp_get_current') {
      return { status: 200, body: { smzdm_id: '1234567890', nickname: 'DemoUser' } };
    }
    if (input.url === 'https://post.smzdm.com/api/draft/abc12345') {
      return { status: 200, body: { error_code: 0, error_msg: '', data: state } };
    }
    if (input.url === 'https://post.smzdm.com/api/image/original') {
      return {
        status: 200,
        body: { error_code: 0, error_msg: '', data: { original_url: 'https://tmpf.smzdm.com/orig.jpg', width: 1344, height: 756 } },
      };
    }
    if (input.url === 'https://post.smzdm.com/api/image/crop') {
      return {
        status: 200,
        body: {
          error_code: 0,
          error_msg: '',
          data: [{
            pic_url: 'https://a.zdmimg.com/cropped.jpg_b600.jpg',
            square_pic_url: 'https://a.zdmimg.com/cropped.jpg_a640.jpg',
            width: 1008,
            height: 756,
          }],
        },
      };
    }
    if (input.url === 'https://post.smzdm.com/api/editor/get_token') {
      return { status: 200, body: { error_code: 0, error_msg: '', data: { token: 'csrf-token-1' } } };
    }
    if (input.url === 'https://post.smzdm.com/api/editor/article/submit') {
      assert.equal(input.headers._csrf_token, 'csrf-token-1');
      const params = new URLSearchParams(input.body);
      submitTypes.push(params.get('submit_type'));
      state = makeDraft({
        article_title: params.get('title'),
        article_content: params.get('editorValue'),
        article_image: {
          pic_url: params.get('focus_image'),
          pic_width: Number(params.get('pic_width') || 0),
          pic_height: Number(params.get('pic_height') || 0),
        },
        topic_list: [{ topic_id: 659075, article_title: '开源软件' }],
        submit_time: params.get('submit_type') === 'submit' ? '2026-12-26 23:40:00' : '0000-00-00 00:00:00',
      });
      return { status: 200, body: { error_code: 0, error_msg: '', data: { article_id: 'abc12345' } } };
    }
    throw new Error('Unexpected URL: ' + input.url);
  });

  const saved = await api.smzdm({
    operation: 'save',
    account: '1234567890',
    articleId: 'abc12345',
    title: '开源工具实测分享',
    html: '<p>正文内容</p><p><img src="https://am.zdmimg.com/demo.jpg"></p>',
    coverUrl: 'https://am.zdmimg.com/demo.jpg',
    coverWidth: 1344,
    coverHeight: 756,
    topics: [{ topicId: '659075', title: '开源软件' }],
  });
  assert.equal(saved.status, 'draft');
  assert.equal(saved.title, '开源工具实测分享');
  assert.equal(saved.cover.url, 'https://a.zdmimg.com/cropped.jpg_b600.jpg');
  assert.equal(saved.html, '<p>正文内容</p><img src="https://am.zdmimg.com/demo.jpg">');
  assert.match(saved.revision, /^[a-f0-9]{64}$/);

  await assert.rejects(
    () => api.smzdm({ operation: 'publish', account: '1234567890', articleId: 'abc12345', revision: '0'.repeat(64) }),
    /changed since review/,
  );

  const published = await api.smzdm({
    operation: 'publish',
    account: '1234567890',
    articleId: 'abc12345',
    revision: saved.revision,
  });
  assert.deepEqual(published, {
    status: 'submitted',
    account: '1234567890',
    articleId: 'abc12345',
    url: 'https://post.smzdm.com/edit/abc12345',
    title: '开源工具实测分享',
  });
  assert.deepEqual(submitTypes, ['manul_save', 'submit']);

  await assert.rejects(
    () => api.smzdm({ operation: 'publish', account: '1234567890', articleId: 'abc12345', revision: saved.revision }),
    /already been submitted/,
  );
});

test('smzdm rejects overlong titles, missing cover on publish, and changed accounts', async () => {
  const state = makeDraft({ article_title: '测试标题', article_content: '<p>正文</p>' });
  const api = plugin(async (action, input) => {
    if (input.url === 'https://zhiyou.smzdm.com/user/info/jsonp_get_current') {
      return { status: 200, body: { smzdm_id: '1234567890', nickname: 'DemoUser' } };
    }
    if (input.url === 'https://post.smzdm.com/api/draft/abc12345') {
      return { status: 200, body: { error_code: 0, error_msg: '', data: state } };
    }
    throw new Error('Unexpected URL: ' + input.url);
  });

  await assert.rejects(
    () => api.smzdm({ operation: 'save', account: '1234567890', articleId: 'abc12345', title: '一'.repeat(31), html: '<p>x</p>' }),
    /at most 30 characters/,
  );
  await assert.rejects(
    () => api.smzdm({ operation: 'save', account: '9999999999', articleId: 'abc12345', title: 'ok', html: '<p>x</p>' }),
    /account changed/,
  );
  const reviewed = await api.smzdm({ operation: 'review', args: ['abc12345'] });
  await assert.rejects(
    () => api.smzdm({ operation: 'publish', account: '1234567890', articleId: 'abc12345', revision: reviewed.revision }),
    /requires a cover image/,
  );
});
