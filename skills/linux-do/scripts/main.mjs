import { feed, topic } from './topics.mjs';

export const name = 'linux-do';
export const description = 'Track engagement on public LINUX DO topics';

export default function register(app) {
  app.command('topic <topic>', input => topic(app, input), 'Read topic totals by ID or link');
  app.command('feed [view]', input => feed(app, input), 'Read the first batch of latest (default) or hot topics');
}
