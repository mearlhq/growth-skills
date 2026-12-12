import { articles, hot } from './articles.mjs';

export const name = 'juejin';
export const description = 'Compare public Juejin articles and their engagement';

export default function register(app) {
  app.command('hot [category]', input => hot(app, input), 'Read the overall hot list or a category ID');
  app.command('articles <user> [cursor]', input => articles(app, input), 'Read one page by author ID or profile URL');
}
