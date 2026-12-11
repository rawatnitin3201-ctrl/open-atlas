# AWS Amplify migration (isolated experiment)

This branch adds a Next.js server-side adapter around the existing Atlas Worker, so the same HTML, CSS, JavaScript and API paths can run in AWS Amplify **without rewriting or removing the Cloudflare deployment**.

## Why this exists

The original `wrangler.jsonc` and `worker/build.mjs` target Cloudflare Workers. A basic Amplify static deployment of `dist/` would not host the dynamic `/api/world-news`, `/api/india-news`, `/api/story` and `/api/news-search` endpoints. This AWS experiment uses a supported Next.js server route to reuse `dist/server/index.js` and the backend handlers.

## Files introduced

- `package.json`: Next.js runtime and builds the original worker before Next.js.
- `app/[[...path]]/route.js`: handles the site's GET/HEAD routes and forwards requests to the generated Atlas Worker fetch handler.
- `amplify.jsonc`: new AWS Amplify setup; builds with the official Next.js adapter and emits `.amplify/`.
- `tests/aws-routes.mjs`: simple local tests for the preserved static routes and method status codes.
- `.gitignore`: ignores Next.js, AWS build outputs and dependencies.

## Safe console setup (no migration or DNS change yet)

1. **Keep Cloudflare connected** and serving the existing public site.
2. In AWS Amplify's **Configure your app** page, select GitHub repo `rawatnitin3201-ctrl/open-atlas`.
3. For an initial isolated deployment, select branch **`aws-migration`** and app name `open-atlas-aws`. This creates an AWS-hosted test environment, not a replacement for the current Cloudflare site.
4. Framework: **Next.js** (rather than Other); root directory: `./`.
5. Leave **Add a database and authentication** unchecked; this project currently has neither.
6. The committed `amplify.jsonc` should supply build settings:
   - Install: `npm install --no-audit --no-fund`
   - Build: `npx @aws-amplifygen3/adapter-nextjs`
   - Output directory: `.amplify`
7. Review the AWS plan, prices and quotas before choosing **Create and deploy**. This creates AWS resources that may cost money.
8. Inspect build logs. Test `/`, `/news`, `/india`, `/story`, styles/scripts, and the live news/search/story APIs on the new AWS test URL. Third-party feeds may fail independently and should not be mistaken for a deployment success.
9. Only after AWS tests pass, merge the migration code into `main`, then configure AWS production to track `main`. Changes to `development` should deploy in preview, and merging an approved PR to `main` should deploy in production.
10. Migrate a custom domain/DNS only after AWS production has been verified. Disconnect Cloudflare only when you no longer need it.

## Development and validation

On a Node.js 24 environment:

```sh
npm install
npm run test:routes
npm run build
npm run start
```

The API is network-backed. Verify each dynamic API endpoint against the deployed AWS URL; the smoke test does not assert that external news publishers respond.

## Limitations

This is an AWS-specific integration draft, **not yet verified by a successful AWS deployment**. The Next.js adapter must build successfully on your account. Worker in-memory caches are per running instance; they are not shared among AWS compute instances. AWS costs and quotas are separate from Cloudflare. A deployment failure should leave the current Cloudflare site untouched.

Official AWS docs:
- https://docs.aws.amazon.com/amplify/latest/userguide/ssr-amplify-support.html
- https://docs.aws.amazon.com/amplify/latest/userguide/multi-environments.html
