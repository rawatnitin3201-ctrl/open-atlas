export const publishers = [
  {name: 'BBC News', feed: 'https://feeds.bbci.co.uk/news/world/rss.xml', domains: ['bbc.com', 'bbc.co.uk']},
  {name: 'Al Jazeera', feed: 'https://www.aljazeera.com/xml/rss/all.xml', domains: ['aljazeera.com']},
  {name: 'Africanews', feed: 'https://africanews.com/feed/rss', domains: ['africanews.com']},
  {name: 'ABC News Australia', feed: 'https://www.abc.net.au/news/feed/104217382/rss.xml', domains: ['abc.net.au']},
  {name: 'Le Monde', feed: 'https://www.lemonde.fr/en/international/rss_full.xml', domains: ['lemonde.fr']},
];

const entities = {amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' '};
const fiveMinutes = 5 * 60 * 1000;
const day = 24 * 60 * 60 * 1000;
let recent;

function decode(value) {
  return value.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&(#(?:x[\da-f]+|\d+)|\w+);/gi, (entity, code) => {
    if (code[0] !== '#') return entities[code] ?? entity;
    const point = /^#x/i.test(code) ? Number.parseInt(code.slice(2), 16) : Number(code.slice(1));
    return point > 0 && point <= 0x10ffff && (point < 0xd800 || point > 0xdfff) ? String.fromCodePoint(point) : '';
  }).trim();
}

function articleUrl(value, domains) {
  try {
    const url = new URL(value);
    const fromPublisher = domains.some((domain) => url.hostname === domain || url.hostname.endsWith(`.${domain}`));
    if (!fromPublisher || url.username || url.password || !['http:', 'https:'].includes(url.protocol)) return undefined;
    url.protocol = 'https:';
    return url.href;
  } catch {
    return undefined;
  }
}

export function parseFeed(xml, publisher, now = Date.now()) {
  const stories = [];
  for (const [, item] of xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi)) {
    const title = decode(item.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1] || '')
      .replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
    const url = articleUrl(decode(item.match(/<link\b[^>]*>([\s\S]*?)<\/link>/i)?.[1] || ''), publisher.domains);
    const published = Date.parse(decode(item.match(/<pubDate\b[^>]*>([\s\S]*?)<\/pubDate>/i)?.[1] || ''));
    if (title && url && published <= now + fiveMinutes && published >= now - 7 * day) {
      stories.push({title, url, publisher: publisher.name, publishedAt: new Date(published).toISOString()});
    }
  }
  return [...new Map(stories.map((story) => [story.url, story])).values()]
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)).slice(0, 12);
}

async function fetchFeed(publisher, now) {
  const response = await fetch(publisher.feed, {
    signal: AbortSignal.timeout(6500),
    headers: {Accept: 'application/rss+xml, application/xml;q=0.9, text/xml;q=0.8, */*;q=0.5'},
  });
  if (!response.ok) throw new Error(`${publisher.name} returned ${response.status}`);
  return parseFeed(await response.text(), publisher, now);
}

export async function newsResponse() {
  const now = Date.now();
  if (recent && now - recent.checkedAt < fiveMinutes) return Response.json(recent.body);

  const feeds = await Promise.allSettled(publishers.map((publisher) => fetchFeed(publisher, now)));
  const stories = feeds.flatMap((feed) => feed.status === 'fulfilled' ? feed.value : []);
  const activePublishers = new Set(stories.map((story) => story.publisher)).size;
  if (stories.length) {
    const body = {stories, activePublishers, publisherCount: publishers.length, checkedAt: new Date(now).toISOString(), stale: false};
    recent = {checkedAt: now, body};
    return Response.json(body);
  }
  if (recent && now - recent.checkedAt < day) {
    return Response.json({...recent.body, stale: true});
  }
  return Response.json({error: 'Publisher feeds are temporarily unavailable.'}, {status: 503});
}
