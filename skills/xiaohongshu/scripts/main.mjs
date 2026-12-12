import { explore, profile } from './profile.mjs';

export const name = 'xiaohongshu';
export const description = 'Read public Xiaohongshu profile and note counters';

export default function register(app) {
  app.command('explore', input => explore(app, input), 'Read one batch of public discovery notes');
  app.command('profile <profile>', input => profile(app, input), 'Read profile metrics by public user ID or profile URL');
}
