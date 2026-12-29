# Geardown (repo « Cielo »)

Electronic logbook for professional pilots. Website and web app at https://geardown.app, iPhone app on the App Store
(id 6835045024). The owner writes in French: answer in French.

## Layout

- `apps/web`: Next.js site and web app. Vercel deploys `main` to production.
- `apps/mobile`: Expo iOS app (bundle `app.geardown.logbook`, Expo owner `strato-app`, slug `strato`).
- `packages/core`: shared logic (night time, FTL, imports, duplicates…). `packages/sync`: sync.
- `supabase/migrations`: SQL migrations, numbered (`00NN_name.sql`). `supabase/functions`: edge functions.
- `marketing/`: Instagram reels (`marketing/viral`, README there), plans, captions.
- `docs/`: product and technical notes (definitions of hours, FTL hypotheses, matching rules, backlog).

## Working rules (agreed with the owner)

- Work on a `claude/<topic>` branch; commit and push. Never put a model id in commits.
- **Publish the website only when asked** ("publie" / "publish"): fast-forward `main`
  (`git push origin HEAD:main`), wait for the Vercel deployment to be READY, check the live site.
- **iPhone over-the-air update only when asked** ("envoie la mise à jour") or as part of an approved plan.
- **Ask before any change to production data or schema** (migrations, updates, deletes). Read-only queries are fine.
- **Never publish on Instagram without an explicit request.** Media must be served from
  `geardown.app/social/...` (add them under `apps/web/public/social/`, publish the site, then post).
  If a post call times out, check whether it was posted before retrying.
- **Every new reel has the quality of the date line reel** (`marketing/viral/date-line.html`, chosen by the owner as the
  reference): follow "Quality standard" in `marketing/viral/README.md`.
- No real attacks, no tests against production data without the owner's go-ahead.
- Never print, ask for or commit secrets. Never send the owner's personal details to outside services.
- Texts for pilots: do not use only Air France examples; do not claim features the app does not have.

- **Every new feature a pilot can see is announced by the tutorial** when the app or the site opens ("Nouvelle
  fonctionnalité !"): add it at the end of `COACH_NEWS` in `packages/core/src/coach.ts` (en, fr, de, es), with
  `since` = the publication time, and mark its button (`<Coach id>` in the app, `data-coach` on the site). Not for fixes.

## Services and how to reach them from a cloud session

Tokens are stored as network secrets on the cloud environment and injected by the proxy: send a dummy value.

| Service | Use | Auth header to send |
|---|---|---|
| Supabase Management API, project `skfqdpqvjwkkyknhfcgn` | SQL, function deploys, logs | `Authorization: Bearer ` + `sbp_` followed by 40 zeros (placeholder) |
| Vercel API | deployment status | `Authorization: Bearer dummy` |
| Stripe, RevenueCat | subscriptions | dummy bearer |
| Expo (EAS) | iOS OTA updates | `EXPO_TOKEN=dummy` |

- SQL: `POST https://api.supabase.com/v1/projects/skfqdpqvjwkkyknhfcgn/database/query` with `{"query": "..."}`.
  PostgREST returns at most 1,000 rows per request: page large reads (`.range`).
- Function deploy: `POST .../functions/deploy?slug=<name>` multipart, part `metadata`
  (`{"entrypoint_path":"<name>/index.ts","name":"<name>","verify_jwt":false}`) plus every file it imports,
  including `_shared/*.ts`.
- Cron jobs (pg_cron): `cielo-license-alerts` (06:00 UTC), `cielo-lifecycle-emails` (hourly at :17),
  `cielo-trial-reminders` (08:15 UTC), `cielo-import-steps-purge` (03:40 UTC, SQL only). The first three call functions with secrets from the vault: never read them.
- Vercel production deployments:
  `curl -s "https://api.vercel.com/v6/deployments?limit=10&target=production" -H "Authorization: Bearer dummy"`,
  match `meta.githubCommitSha`.
- OTA: `cd apps/mobile && EXPO_TOKEN=dummy npx -y eas-cli@latest update --channel production --environment production --platform ios --message "..." --non-interactive`
- E-mails go out through Resend from `contact@geardown.app` (lifecycle) and `alerts@geardown.app` (licence alerts).

## Checks before pushing

- `cd packages/core && npx vitest run`
- `npx tsc --noEmit -p .` in `packages/core`, `apps/web`, `apps/mobile`

## Cloud environment to recreate on another account

Network: limited, package managers and MCP servers allowed, plus these hosts: github.com, api.github.com,
api.vercel.com, upload.wikimedia.org, commons.wikimedia.org, skfqdpqvjwkkyknhfcgn.supabase.co,
cielo-ecru.vercel.app, eoimages.gsfc.nasa.gov, wjomdrhvpddbyzzirhgn.supabase.co, api.adsb.lol, rdap.verisign.com,
pubapi.registry.google, rdap.identitydigital.services, rdap.nic.fr, geardown.app, www.geardown.app,
api.appstoreconnect.apple.com, res-prod.buzzy.now, cdn.openart.ai, cloudflare-dns.com, www.pexels.com,
videos.pexels.com, images.pexels.com, northamerica-1.object-storage.apple.com, auth.geardown.app,
sofia-briefing.aviation-civile.gouv.fr, www.sia.aviation-civile.gouv.fr, lh3.googleusercontent.com, i.imgflip.com,
app.heycatch.ai, api.indexnow.org.

Network secrets (new tokens, one per service): api.supabase.com, api.vercel.com, api.stripe.com,
api.revenuecat.com, api.expo.dev. claude.ai connectors used: Windsor.ai (Instagram account `geardown_app`),
Buzzy (voice-overs), OpenArt and SYZEL (images, video), Microsoft 365.

## Open items (December 2026)

- Apple "Hide My Email" users: the owner must register `geardown.app` (and Resend's sending subdomain) and the
  addresses above in Apple Developer, Sign in with Apple for Email Communication. Proposed, not started: ask those
  users for a verified contact e-mail.
- Conversion: App Store first on iPhone, `/ig` landing page for the Instagram bio, clicks counted in
  `site_clicks` (admin overview). Read the funnel after a few days; the first trials end late December.
- PIC/SIC/PICUS reel ready on branch `claude/reel-pic-sic-picus` (not published).
- Table `funnel_daily` (migration 0024) was never applied in production.
