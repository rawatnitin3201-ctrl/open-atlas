import { mkdir, readFile, writeFile } from 'node:fs/promises';

const root = new URL('../dist/', import.meta.url);
const server = new URL('server/', root);
const files = {};
for (const [path, file, contentType] of [
  ['/', 'index.html', 'text/html; charset=utf-8'],
  ['/india', 'india.html', 'text/html; charset=utf-8'],
  ['/styles.css', 'styles.css', 'text/css; charset=utf-8'],
  ['/app.js', 'app.js', 'text/javascript; charset=utf-8'],
  ['/globe.png', 'globe.png', 'image/png'],
]) {
  const content = await readFile(new URL(file, root));
  const binary = contentType.startsWith('image/');
  files[path] = {contentType, binary, body: content.toString(binary ? 'base64' : 'utf8')};
}
const news = await readFile(new URL('news.mjs', import.meta.url), 'utf8');
const worker = `${news}\nconst files = ${JSON.stringify(files)};\n${String.raw`
export default {
  async fetch(request, env) {
    const {pathname} = new URL(request.url);
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response('Method not allowed', {status: 405, headers: {Allow: 'GET, HEAD'}});
    }
    if (pathname === '/api/world-news' || pathname === '/api/india-news') {
      const response = await newsResponse(env, pathname === '/api/india-news' ? 'india' : 'world');
      response.headers.set('Cache-Control', 'no-store');
      return request.method === 'HEAD' ? new Response(null, response) : response;
    }
    const page = pathname === '/india/' ? '/india' : pathname;
    const file = Object.hasOwn(files, page) ? files[page] : undefined;
    if (!file) return new Response('Not found', {status: 404});
    const body = request.method === 'HEAD' ? null : file.binary ? Uint8Array.from(atob(file.body), (char) => char.charCodeAt(0)) : file.body;
    return new Response(body, {headers: {'Content-Type': file.contentType, 'Cache-Control': 'no-cache'}});
  },
};
`}`;
await mkdir(server, {recursive: true});
await writeFile(new URL('index.js', server), worker);
