# CLAUDE.md — akaash-portfolio

> **Read `~/Desktop/Projects/brain2/PROFILE.md` first**, then `brain2/MEMORY.md`, then
> `brain2/20_Career/positioning.md` — the canonical positioning doc, including its
> "Scope of claims" table. Do not write copy that exceeds it.
>
> **File what matters back to `brain2`.** Code lives here; the reasoning lives in the vault.
> Decisions, corrections, verified facts, and discovered constraints go to the right area
> (`20_Career/`, `40_Finance/`, `50_People/`, `60_Projects/`, `70_Content/`, `90_Meta/`), with a
> one-line pointer in `brain2/MEMORY.md`. Unsorted thoughts go to `brain2/00_Inbox/`. Anything not
> written down is lost when the chat closes. See the full rule in `~/Desktop/Projects/CLAUDE.md`.

Akaash's public site at **akaash.app**. Next.js 16 App Router + MUI, auto-deployed to Vercel.
**This repo is public.** Nothing personal, financial, or confidential belongs here.

## Where the copy lives

| File | Holds |
|---|---|
| `src/config/site.ts` | site title, description, keywords |
| `src/data/projects.ts` | project cards |
| `src/data/experience.ts` | roles and highlights |
| `src/components/Hero.tsx`, `About.tsx` | headline and about copy |

## Rules

- **Never fabricate** experience, metrics, titles, or dates. Use `[FILL]` and ask.
- **No long dashes** in visible copy. Commas, parentheses, or a colon. En dashes in date ranges are fine.
- Bullets: one idea each, outcome in the first eight words, 20–30 words.
- **Never commit** `PROMPT-*.md` working files — they're gitignored and live in
  `brain2/60_Projects/prompts/`.
- **Alternate section backgrounds on the homepage** (black, grey `background.paper`, black, ...). Never two
  neighbours the same. Order lives in `src/app/page.tsx`.
- **Every post has `tags`** (`src/data/blog.ts`, `src/data/writing.ts`): 3 to 6 specific terms, reuse
  existing tags first. They feed filters, article meta and JSON-LD, and `llms.txt`.
- Verify `npm run build` and `npm run lint` pass before finishing.

Working prompts for this repo: `~/Desktop/Projects/brain2/60_Projects/prompts/`

## Analytics (added 2026-11-30)
Humans: PostHog + consent dialog. Bots and AI agents: server-side log in `src/proxy.ts`. Weekly traffic email:
Vercel cron. **Read `docs/analytics.md` before touching any of it** (`proxy.ts`, `src/utils/bot-classify.ts`,
`src/instrumentation-client.ts`, `CookieConsent.tsx`, `ReadTracker.tsx`, `src/app/api/cron/`, `/privacy`).
- This repo is public: docs here hold architecture and env var **names** only. Project IDs, database project
  refs, email addresses and the private reasoning go in `brain2/60_Projects/akaash-portfolio-analytics.md`.
- If you change what is collected, update `/privacy` (`src/app/privacy/page.tsx`) in the same commit.
- `npm test` runs vitest. Keep `npm run lint` and `npm run build` green.
