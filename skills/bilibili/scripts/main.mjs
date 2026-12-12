export const name = 'bilibili';
export const description = 'Check the public performance of a Bilibili video';

function parseVideo(input) {
  const value = input.video;
  if (Object.keys(input).length === 1 && typeof value === 'string') {
    const link = /^https?:\/\/(?:www\.|m\.)?bilibili\.com\/video\/(BV[a-zA-Z0-9]{10})\/?(?:[?#].*)?$/.exec(value);
    if (link) return link[1];
    if (/^BV[a-zA-Z0-9]{10}$/.test(value)) return value;
  }
  throw new Error('Expected one BV ID or a bilibili.com/video/ URL.');
}

function count(value) {
  return Number.isSafeInteger(value) && value >= 0 ? value : null;
}

async function video(app, input) {
  const bvid = parseVideo(input);
  const { status, body } = await app.invoke('send_request', {
    method: 'GET', url: 'https://api.bilibili.com/x/web-interface/view',
    params: { bvid }, withCookies: false, responseType: 'auto',
  });
  if (status !== 200) throw new Error('Bilibili request failed (HTTP ' + status + ').');
  if (body?.code === -352) throw new Error('Bilibili requires verification. Stop and try later.');
  if (body?.code !== 0) throw new Error('Bilibili video unavailable or access denied.');
  const data = body.data;
  if (data?.bvid !== bvid || typeof data.title !== 'string' || !data.stat ||
      !Number.isSafeInteger(data.pubdate) || !Number.isFinite(new Date(data.pubdate * 1000).getTime())) {
    throw new Error('Invalid or mismatched Bilibili video.');
  }
  const { view, danmaku, reply, favorite, coin, share, like } = data.stat;
  const metrics = {
    views: count(view), likes: count(like), comments: count(reply), favorites: count(favorite),
    coins: count(coin), shares: count(share), danmaku: count(danmaku),
  };
  if (Object.values(metrics).every(value => value === null)) throw new Error('No video metrics available.');
  return {
    bvid, title: data.title, url: 'https://www.bilibili.com/video/' + bvid,
    createdAt: new Date(data.pubdate * 1000).toISOString(), ...metrics,
  };
}

export default function register(app) {
  app.command('video <video>', input => video(app, input), 'Read public video stats by BV ID or URL');
}
