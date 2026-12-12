import { readNode, readTopic } from './topics.mjs';

export const name = 'v2ex';
export const description = 'Check public V2EX discussions and reply counts';

export default function register(app) {
  app.command('topic <topic>', input => readTopic(app, input), 'Look up a topic by ID or V2EX URL');
  app.command('node <node>', input => readNode(app, input), 'Read one batch of topics by node name');
}
