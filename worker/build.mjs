import { mkdir, readFile, writeFile } from 'node:fs/promises';

const root = new URL('../dist/', import.meta.url);
const server = new URL('server/', root);
const files = {};
for (const [path, file, contentType] of [
  ['/', 'index.html', 'text/html; charset=utf-8'],
  ['/story', 'story.html', 'text/html; charset=utf-8'],
  ['/styles.css', 'styles.css', 'text/css; charset=utf-8'],
  ['/newsroom.css', 'newsroom.css', 'text/css; charset=utf-8'],
  ['/translate-news.js', 'translate-news.js', 'text/javascript; charset=utf-8'],
  ['/app.js', 'app.js', 'text/javascript; charset=utf-8'],
  ['/story.js', 'story.js', 'text/javascript; charset=utf-8'],
  ['/report-image.js', 'report-image.js', 'text/javascript; charset=utf-8'],
  ['/reading-context.js', 'reading-context.js', 'text/javascript; charset=utf-8'],
  ['/globe.png', 'globe.png', 'image/png'],
  ['/antique-globe.js', 'antique-globe.js', 'text/javascript; charset=utf-8'],
  ['/engraved-map.js', 'engraved-map.js', 'text/javascript; charset=utf-8'],
  ['/terrain.png', 'terrain.png', 'image/png'],
  ['/reading.ttf', 'reading.ttf', 'font/ttf'],
  ['/study-languages.json', 'study-languages.json', 'application/json; charset=utf-8'],
  ['/reading-license.txt', 'reading-license.txt', 'text/plain; charset=utf-8'],
  ['/d3.min.js', 'd3.min.js', 'text/javascript; charset=utf-8'],
  ['/countries.json', 'countries.json', 'application/json; charset=utf-8'],
]) {
  const content = await readFile(new URL(file, root));
  const binary = contentType.startsWith('image/') || contentType.startsWith('font/');
  files[path] = {contentType, binary, body: content.toString(binary ? 'base64' : 'utf8')};
}
const editionTemplate = await readFile(new URL('edition.html', root), 'utf8');
for (const [path, edition, title, description] of [
  ['/news', 'world', 'World briefing', 'Follow changes across borders, from climate and science to public affairs. Explore the subjects that matter to you.'],
  ['/india', 'india', 'India briefing', 'Explore public decisions, education and the economy across India. Find updates by state, subject or keyword.'],
]) {
  const body = editionTemplate.replaceAll('{{TITLE}}', title).replaceAll('{{DESCRIPTION}}', description)
    .replaceAll('{{EDITION}}', edition).replace('{{WORLD_CURRENT}}', edition === 'world' ? ' aria-current="page"' : '')
    .replace('{{INDIA_CURRENT}}', edition === 'india' ? ' aria-current="page"' : '');
  const claim = edition === 'india'
    ? '<h3>Did a viral video show a real family confrontation in Bihar?</h3><p>In its 4 December 2026 investigation, Alt News traced the clip to a staged drama. The actors described filming the scene, and one posted behind-the-scenes footage.</p><a href="https://www.altnews.in/scripted-video-falsely-viral-as-distressed-father-confronting-spoilt-daughter-in-bihar/">See the interviews and footage</a>'
    : '<h3>Does a revision to US growth figures show the original estimate was manipulated?</h3><p>On 2 December 2026, FactCheck.org found no evidence for that allegation. Its review explains how the statistics agency revises GDP as more data arrives and links to the agency’s records.</p><a href="https://www.factcheck.org/2026/12/trump-offers-no-evidence-to-support-his-claims-of-fake-gdp-figures/">Read the evidence behind the finding</a>';
  const help = edition==='india' ? '<h2>Help with everyday problems</h2><p>Trying to get a refund or resolve a complaint about a purchase? The <a href="https://consumerhelpline.gov.in/public/">National Consumer Helpline</a> lets you register a grievance and track the response.</p><p>Looking for help with education, housing or other expenses? Use <a href="https://www.myscheme.gov.in/">myScheme</a> to find government schemes and check the eligibility rules for your circumstances.</p>' : '';
  files[path] = {contentType: 'text/html; charset=utf-8', binary: false, body: body.replace('{{CLAIM_CHECK}}', claim).replace('{{HOUSEHOLD_HELP}}', help)};
}
const news = await readFile(new URL('news.mjs', import.meta.url), 'utf8');
const search = await readFile(new URL('search.mjs', import.meta.url), 'utf8');
const reviews = await readFile(new URL('reviews.mjs', import.meta.url), 'utf8');
const worker = `${news}\n${search}\n${reviews}\nconst files = ${JSON.stringify(files)};\n${String.raw`
export default {
  async fetch(request, env) {
    const {pathname, searchParams} = new URL(request.url);
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response('Method not allowed', {status: 405, headers: {Allow: 'GET, HEAD'}});
    }
    if (pathname === '/api/world-news' || pathname === '/api/india-news' || pathname === '/api/story' || pathname === '/api/news-search') {
      const response = await checkedResponse(pathname, searchParams);
      response.headers.set('Cache-Control', 'no-store');
      return request.method === 'HEAD' ? new Response(null, response) : response;
    }
    const page = pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname;
    const file = Object.hasOwn(files, page) ? files[page] : undefined;
    if (!file) return new Response('Not found', {status: 404});
    const body = request.method === 'HEAD' ? null : file.binary ? Uint8Array.from(atob(file.body), (char) => char.charCodeAt(0)) : file.body;
    return new Response(body, {headers: {'Content-Type': file.contentType, 'Cache-Control': 'no-cache'}});
  },
};
`}`;
await mkdir(server, {recursive: true});
await writeFile(new URL('index.js', server), worker);
