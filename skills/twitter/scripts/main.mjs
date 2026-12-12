import { embed, stats } from './post.mjs';

export const name = 'twitter';
export const description = 'Check public X (Twitter) posts and engagement';

export default function register(app) {
  app.command('stats <post>', input => stats(app, input), 'Read post counters by ID or link');
  app.command('embed <post>', input => embed(app, input), 'Verify the public oEmbed and resolve the author link');
}
