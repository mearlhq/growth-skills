import * as bilibili from './bilibili.mjs';
import * as campaign from './campaign.mjs';
import * as juejin from './juejin.mjs';
import * as editor from './juejin-editor.mjs';
import * as linuxDo from './linux-do.mjs';
import * as reddit from './reddit.mjs';
import * as smzdm from './smzdm.mjs';
import * as twitter from './twitter.mjs';
import * as v2ex from './v2ex.mjs';
import * as xiaohongshu from './xiaohongshu.mjs';
import * as zhihu from './zhihu.mjs';

export const name = 'growth';
export const description = 'Promote products and measure campaign results across platforms';

function dispatch(command, operations, input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new Error(`Expected an input object for ${command}.`);
  }
  const { operation, args, ...rest } = input;
  const spec = typeof operation === 'string' && Object.hasOwn(operations, operation) ? operations[operation] : null;
  if (!spec) {
    const allowed = Object.keys(operations).join(', ');
    throw new Error(`Unknown ${command} operation${operation ? ': ' + operation : ''}. Expected one of: ${allowed}.`);
  }
  const params = spec.params ?? [];
  if (args !== undefined) {
    if (!Array.isArray(args)) {
      throw new Error(`Expected args to be an array for ${command} ${operation}.`);
    }
    if (args.length > params.length) {
      throw new Error(`Too many positional arguments for ${command} ${operation}.`);
    }
    for (let i = 0; i < args.length; i += 1) {
      const key = params[i];
      if (Object.hasOwn(rest, key)) {
        throw new Error(`Duplicate argument: ${key}`);
      }
      rest[key] = args[i];
    }
  }
  return spec.run(rest);
}

export const commandOperations = {
  campaign: ['link', 'delta', 'report'],
  v2ex: ['topic', 'node'],
  'linux-do': ['topic', 'feed'],
  juejin: ['hot', 'articles', 'options', 'account', 'preview', 'draft', 'review', 'publish'],
  bilibili: ['video', 'upload'],
  zhihu: ['answer', 'comment', 'review', 'publish', 'article'],
  xiaohongshu: ['explore', 'profile', 'upload', 'status'],
  twitter: ['compose', 'stats', 'embed', 'upload'],
  reddit: ['post', 'submitted', 'subreddit', 'submit', 'comment', 'upload'],
  smzdm: ['account', 'topics', 'review', 'upload', 'save', 'publish'],
};

export default function register(app) {
  const add = (command, operations, help) => {
    app.command(`${command} <operation> [args...]`, input => dispatch(command, operations, input), help);
  };

  add('campaign', {
    link: { params: ['url', 'source', 'campaign', 'medium', 'content'], run: campaign.link },
    delta: { run: campaign.delta },
    report: { run: campaign.report },
  }, 'Local campaign utilities: link <url> <source> <campaign> [medium] [content], delta (JSON), report (JSON)');

  add('v2ex', {
    topic: { params: ['topic'], run: input => v2ex.readTopic(app, input) },
    node: { params: ['node'], run: input => v2ex.readNode(app, input) },
  }, 'V2EX reads: topic <topic>, node <node>');

  add('linux-do', {
    topic: { params: ['topic'], run: input => linuxDo.topic(app, input) },
    feed: { params: ['view'], run: input => linuxDo.feed(app, input) },
  }, 'LINUX DO reads: topic <topic>, feed [view]');

  add('juejin', {
    hot: { params: ['category'], run: input => juejin.hot(app, input) },
    articles: { params: ['user', 'cursor'], run: input => juejin.articles(app, input) },
    options: { params: ['keyword'], run: input => editor.options(app, input) },
    account: { run: input => editor.account(app, input) },
    preview: { run: editor.preview },
    draft: { run: input => editor.create(app, input) },
    review: { params: ['account', 'draftId'], run: input => editor.review(app, input) },
    publish: { params: ['account', 'draftId', 'revision'], run: input => editor.publish(app, input) },
  }, 'Juejin: hot [category], articles <user> [cursor], options <keyword>, account (auth read), preview (local JSON), draft (experimental private write JSON), review <account> <draftId> (auth read), publish <account> <draftId> <revision> (experimental public write)');

  add('bilibili', {
    video: { params: ['video'], run: input => bilibili.video(app, input) },
    upload: { run: input => bilibili.upload(app, input) },
  }, 'Bilibili: video <video>, upload (private upload JSON)');

  add('zhihu', {
    answer: { params: ['tabId'], run: input => zhihu.answer(app, input) },
    comment: { run: input => zhihu.comment(app, input) },
    review: { params: ['tabId'], run: input => zhihu.review(app, input) },
    publish: { run: input => zhihu.publish(app, input) },
    article: { params: ['tabId'], run: input => zhihu.article(app, input) },
  }, 'Zhihu: answer <tabId> (auth read), comment (public write JSON), review <tabId> (auth read), publish (public write JSON), article <tabId> (auth read)');

  add('xiaohongshu', {
    explore: { run: input => xiaohongshu.explore(app, input) },
    profile: { params: ['profile'], run: input => xiaohongshu.profile(app, input) },
    upload: { run: input => xiaohongshu.upload(app, input) },
    status: { run: input => xiaohongshu.status(app, input) },
  }, 'Xiaohongshu: explore, profile <profile> (auth read), upload (private upload JSON), status (auth read JSON)');

  add('twitter', {
    compose: { params: ['text', 'url'], run: twitter.compose },
    stats: { params: ['post'], run: input => twitter.stats(app, input) },
    embed: { params: ['post'], run: input => twitter.embed(app, input) },
    upload: { run: input => twitter.upload(app, input) },
  }, 'X / Twitter: compose <text> [url] (local preview), stats <post>, embed <post>, upload (private upload JSON)');

  add('reddit', {
    post: { params: ['post'], run: input => reddit.post(app, input) },
    submitted: { params: ['user', 'limit'], run: input => reddit.submitted(app, input) },
    subreddit: { params: ['subreddit'], run: input => reddit.subreddit(app, input) },
    submit: { run: input => reddit.submit(app, input) },
    comment: { run: input => reddit.comment(app, input) },
    upload: { run: input => reddit.upload(app, input) },
  }, 'Reddit: post <post>, submitted <user> [limit], subreddit <subreddit>, submit (public write JSON), comment (public write JSON), upload (private upload JSON)');

  add('smzdm', {
    account: { run: input => smzdm.account(app, input) },
    topics: { params: ['keyword', 'articleId'], run: input => smzdm.topics(app, input) },
    review: { params: ['articleId'], run: input => smzdm.review(app, input) },
    upload: { run: input => smzdm.upload(app, input) },
    save: { run: input => smzdm.save(app, input) },
    publish: { run: input => smzdm.publish(app, input) },
  }, 'SMZDM: account (auth read), topics <keyword> [articleId] (auth read), review <articleId> (auth read), upload (private write JSON), save (private write JSON), publish (public write JSON)');
}
