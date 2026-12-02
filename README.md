# Hollow & Still

Moonshine stories, Wilkes County history, an interactive holler still, and a merch store.
Live at https://hollowandstill.store

## Run it locally

```powershell
npm install
npm run dev      # http://localhost:4321
npm test         # builds the site, then runs the checks in tests/
```

## Deploy

Pushing to `main` deploys automatically (Cloudflare Workers Builds, Worker `hollowandstill`):

- Build command: `npm run build`
- Deploy command: `npx wrangler deploy`
- Custom domains: `hollowandstill.store`, `www.hollowandstill.store`

`npm run deploy` builds and deploys by hand (normally not needed).

**Lives in Cloudflare only (not in this repo):**
- `www` → root 301 redirect (Redirect Rule on the zone).
- Email Routing for `help@hollowandstill.store`.

## Secrets

Never commit keys. Local secrets go in `.dev.vars` (git-ignored); production secrets go in the Worker's settings in Cloudflare.

## Code map

| What | Where |
| --- | --- |
| Site name, URL, email, menus | `src/consts.ts` |
| Colors, fonts, buttons | `src/styles/global.css` |
| Page shell (head, header, footer) | `src/layouts/Base.astro` |
| Menu button | `src/components/CrateButton.astro` |
| "Coming soon" block | `src/components/ComingSoon.astro` |
| Pages | `src/pages/` |
| Site art (logo, scene images) | `images/` |
| Checks | `tests/site.test.mjs` |
