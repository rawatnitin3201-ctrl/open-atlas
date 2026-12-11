// AWS Amplify / Next.js adapter: preserve the same Atlas responses as Cloudflare Workers.
// The existing build step generates dist/server/index.js before Next.js builds.
import atlas from '../../dist/server/index.js';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

async function handle(request) {
  try {
    return await atlas.fetch(request, process.env);
  } catch (error) {
    console.error('Atlas request failed:', error);
    return Response.json({error: 'Unexpected server error.'}, {status: 500, headers: {'Cache-Control': 'no-store'}});
  }
}

export const GET = handle;
export const HEAD = handle;
