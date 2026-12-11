// This local smoke test checks the shared worker before any AWS deployment.
// Network-backed news and search requests must be tested again on AWS.
import assert from 'node:assert/strict';
import atlas from '../dist/server/index.js';

for (const [path, expectedType] of [
  ['/', 'text/html'],
  ['/news', 'text/html'],
  ['/india', 'text/html'],
  ['/story', 'text/html'],
  ['/styles.css', 'text/css'],
  ['/app.js', 'text/javascript'],
  ['/countries.json', 'application/json'],
]) {
  const result = await atlas.fetch(new Request('https://atlas.example' + path), {});
  assert.equal(result.status, 200, path + ' status');
  assert.ok((result.headers.get('content-type') || '').includes(expectedType), path + ' content type');
  const body = await result.arrayBuffer();
  assert.ok(body.byteLength > 0, path + ' body should not be empty');
}

const rejected = await atlas.fetch(new Request('https://atlas.example/', {method: 'POST'}), {});
assert.equal(rejected.status, 405, 'unsupported request method');

const missing = await atlas.fetch(new Request('https://atlas.example/not-a-route'), {});
assert.equal(missing.status, 404, 'unknown route');

console.log('Atlas shared routes passed. Verify external news/search API behavior on AWS after deployment.');
