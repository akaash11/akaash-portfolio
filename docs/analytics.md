# Analytics on akaash.app

How visitors are measured. This file is in a public repo: it holds architecture and operating notes only.
No keys, no project IDs, no addresses. Private reasoning lives outside this repo.

## What is measured
| Who | How | Where it shows |
|---|---|---|
| Humans | PostHog in the browser, behind a consent dialog | PostHog dashboards |
| Bots, crawlers, AI agents (they run no JavaScript) | Server-side request log in `src/proxy.ts` | Traffic tab in the private admin app |
| Page views and speed | Vercel Web Analytics and Speed Insights (cookieless) | Vercel dashboard |
| Weekly summary | Cron email, Sundays 13:00 UTC | Owner's inbox |

## Humans: PostHog and consent
- Init in `src/instrumentation-client.ts`. Everything goes through `/ingest` (rewritten to PostHog in `next.config.ts`, so ad blockers do not drop it).
- Consent is PostHog's own: `opt_out_capturing_by_default` plus `cookieless_mode: 'on_reject'`. Before a choice, and after Reject, nothing is stored on the device and the visit is counted cookielessly. After Accept, cookies and local storage are used. There is no custom consent cookie.
- The project must have "Cookieless server hash mode" enabled in PostHog, otherwise cookieless events are dropped.
- Session recording is disabled in code because `/privacy` does not mention it. Change both together.
- `src/components/CookieConsent.tsx` is a centered dialog. It is not shown on `/privacy` (that page is where "Details" leads) and the footer's "Cookie settings" link reopens it.
- `src/components/ReadTracker.tsx` sends `post_read_progress` (25/50/75/100%) and `post_read_time` on post pages. `src/utils/analytics.ts` `track()` forwards custom events to PostHog.
- Without `NEXT_PUBLIC_POSTHOG_KEY` PostHog and the dialog stay off. The key is public by design.

## Bots and AI agents: `src/proxy.ts`
- Runs before the CDN cache, so statically generated pages are counted. Writes one row per page request to a table in the admin app's database, using `waitUntil`, so it never slows a response and failures are swallowed.
- Skipped: `/api`, `/ingest`, `_next`, static assets, non-GET, and router prefetch or RSC fetches. Next normalises requests before the proxy runs (the `rsc` header and `?_rsc=` can be gone), so the reliable signal is `Sec-Fetch-Dest`: real navigations send `document`, router fetches send `empty`, bots send nothing.
- `src/utils/bot-classify.ts` is the single source of the bot list (also used by `robots.ts`). Categories: `ai_training`, `ai_search`, `ai_user` (a live agent fetching for a person), `search`, `social` (link previews), `other_bot`, `human`. A user agent is a claim, not proof, so labels can be faked.
- Privacy: the raw IP is never stored, only a hash of salt, day and IP, so a visitor cannot be followed across days. Retention is 180 days. State this on `/privacy` if it changes.
- Logging is off unless `ANALYTICS_SUPABASE_URL` and `ANALYTICS_SUPABASE_KEY` are set.

## Weekly email: `src/app/api/cron/weekly-traffic/route.ts`
- Schedule is in `vercel.json` (`0 13 * * 0`). Vercel crons run on the production deployment only.
- Refuses any caller without `Authorization: Bearer $CRON_SECRET` and sends nothing unless every env var is present. `?preview=1` (same auth) returns the HTML instead of sending.
- `src/utils/weekly-report.ts` builds the email (pure, tested). Last week is derived as the 14 day summary minus the 7 day summary.
- Sends through Resend using the contact form's `RESEND_API_KEY`, `CONTACT_TO_EMAIL`, `CONTACT_FROM_EMAIL`. With Resend's test sender, mail only reaches the Resend account owner.

## Env vars (names only; set in Vercel Production, locally in `.env.local`)
`NEXT_PUBLIC_POSTHOG_KEY`, `ANALYTICS_SUPABASE_URL`, `ANALYTICS_SUPABASE_KEY` (server only, full access, never `NEXT_PUBLIC_`), `ANALYTICS_IP_SALT`, `CRON_SECRET`, plus the existing Resend variables. See `.env.example`. Env changes need a redeploy; `NEXT_PUBLIC_*` values are baked in at build time.

## Tests
`npm test` (vitest): classifier, report builder, cron route auth and send paths. Run `npm run lint` and `npm run build` before shipping.

## Gotchas
- Do not add a second `next dev` in this folder (lock file). Use another port only from a different checkout.
- The Next 16 request log file is `src/proxy.ts` (formerly middleware).
- Never write production secrets into this repo, its docs, tests or commit messages.
