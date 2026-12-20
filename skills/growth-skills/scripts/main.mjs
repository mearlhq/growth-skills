import * as bilibili from './bilibili.mjs';
import * as campaign from './campaign.mjs';
import * as juejin from './juejin.mjs';
import * as editor from './juejin-editor.mjs';
import * as linuxDo from './linux-do.mjs';
import * as reddit from './reddit.mjs';
import * as twitter from './twitter.mjs';
import * as v2ex from './v2ex.mjs';
import * as xiaohongshu from './xiaohongshu.mjs';
import * as zhihu from './zhihu.mjs';

export const name = 'growth';
export const description = 'Promote products and measure campaign results across platforms';

export default function register(app) {
  app.command('campaign-link <url> <source> <campaign> [medium] [content]', campaign.link, 'Build a tagged promotion link locally');
  app.command('campaign-delta', campaign.delta, 'Compare two snapshots of one post locally (JSON input)');
  app.command('campaign-report', campaign.report, 'Compare visits and conversions by channel locally (JSON input)');

  app.command('v2ex-topic <topic>', input => v2ex.readTopic(app, input), 'Read a topic by ID or URL');
  app.command('v2ex-node <node>', input => v2ex.readNode(app, input), 'List topics in a V2EX node');

  app.command('linux-do-topic <topic>', input => linuxDo.topic(app, input), 'Read topic totals by ID or URL');
  app.command('linux-do-feed [view]', input => linuxDo.feed(app, input), 'Read latest (default) or hot topics');

  app.command('juejin-hot [category]', input => juejin.hot(app, input), 'Read the overall or category hot list');
  app.command('juejin-articles <user> [cursor]', input => juejin.articles(app, input), 'List articles by author ID or URL');
  app.command('juejin-options <keyword>', input => editor.options(app, input), 'Find article categories and matching tags');
  app.command('juejin-account', input => editor.account(app, input), 'Check the signed-in author before writing');
  app.command('juejin-preview', editor.preview, 'Validate a Markdown draft locally (JSON input)');
  app.command('juejin-draft', input => editor.create(app, input), 'Experimental write: create one private draft (JSON input)');
  app.command('juejin-review <account> <draftId>', input => editor.review(app, input), 'Read the draft and its current revision');
  app.command('juejin-publish <account> <draftId> <revision>', input => editor.publish(app, input), 'Experimental public write: submit one reviewed draft for publication');

  app.command('bilibili-video <video>', input => bilibili.video(app, input), 'Read video stats by BV ID or URL');
  app.command('bilibili-upload', input => bilibili.upload(app, input), 'Private upload: select one MP4 in the checked editor, without publishing (JSON input)');

  app.command('zhihu-answer <tabId>', input => zhihu.answer(app, input), 'Inspect the open Zhihu answer, counters and current account');
  app.command('zhihu-comment', input => zhihu.comment(app, input), 'Public write: post one reviewed comment on the inspected Zhihu answer (JSON input)');
  app.command('zhihu-review <tabId>', input => zhihu.review(app, input), 'Inspect a saved Zhihu article draft and its publication settings');
  app.command('zhihu-publish', input => zhihu.publish(app, input), 'Public write: submit one reviewed Zhihu draft in its current editor (JSON input)');
  app.command('zhihu-article <tabId>', input => zhihu.article(app, input), 'Check the open article after publication without posting again');

  app.command('xiaohongshu-explore', input => xiaohongshu.explore(app, input), 'Read public discovery notes');
  app.command('xiaohongshu-upload', input => xiaohongshu.upload(app, input), 'Private upload: select one MP4 in the checked editor, without publishing (JSON input)');
  app.command('xiaohongshu-profile <profile>', input => xiaohongshu.profile(app, input), 'Read a profile using the browser session');
  app.command('xiaohongshu-status', input => xiaohongshu.status(app, input), 'Read the review status of one visible note in the creator dashboard (JSON input)');

  app.command('twitter-compose <text> [url]', twitter.compose, 'Build an X composer link locally without posting');
  app.command('twitter-upload', input => twitter.upload(app, input), 'Private upload: select one MP4 or 1-4 images in the checked editor, without publishing (JSON input)');
  app.command('twitter-stats <post>', input => twitter.stats(app, input), 'Read public X counters by post ID or URL');
  app.command('twitter-embed <post>', input => twitter.embed(app, input), 'Verify an X embed and resolve the author link');

  app.command('reddit-post <post>', input => reddit.post(app, input), 'Read a Reddit post, counters, image count and removal state by ID or URL');
  app.command('reddit-submitted <user> [limit]', input => reddit.submitted(app, input), 'List recent Reddit submissions for a user');
  app.command('reddit-subreddit <subreddit>', input => reddit.subreddit(app, input), 'Read subreddit rules and available post flairs before posting');
  app.command('reddit-submit', input => reddit.submit(app, input), 'Public write: submit one reviewed self or link post to a subreddit via Reddit API (JSON input)');
  app.command('reddit-comment', input => reddit.comment(app, input), 'Public write: reply to a Reddit post or comment via Reddit API (JSON input)');
  app.command('reddit-upload', input => reddit.upload(app, input), 'Private upload: select one image in the checked Reddit composer or edit form, without publishing (JSON input)');
}
