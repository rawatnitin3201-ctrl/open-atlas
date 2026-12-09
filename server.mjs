import { createServer } from 'node:http';
import worker from './dist/server/index.js';

const local = 'http://127.0.0.1:4391';
const server = createServer(async (request, response) => {
  try {
    const answer = await worker.fetch(new Request(new URL(request.url, local), {method: request.method}));
    response.writeHead(answer.status, Object.fromEntries(answer.headers));
    response.end(Buffer.from(await answer.arrayBuffer()));
  } catch {
    response.writeHead(500).end('Preview error');
  }
});
server.listen(4391, '127.0.0.1', async () => {
  const home = await fetch(local);
  console.log(`Preview ${local}/ returned HTTP ${home.status}`);
});
