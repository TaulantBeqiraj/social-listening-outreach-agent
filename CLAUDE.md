# Social Listening Outreach Agent

A take-home task for a Full-Stack Next.js Developer role at Amanet (life insurance).

The app finds public Bluesky posts from people going through a life event (a new baby, a new home, the loss of a parent, a new business), judges which posts are worth a careful, human first message, and prepares that message for a team member to review and send by hand. **The app never posts, replies, likes or sends anything.**

Deadline: Wednesday 2 December 2026, 23:59 CET. Submission = live app, public Git repository with full history, demo video (max 5 minutes), one-page write-up.

## How to work on this code, and why

Every part of this code must be easy to read, explain and change. That matters more than clever code or extra features. So:

- **One step at a time.** Work only on the current step from `PLAN.md`. Never start the next step on your own.
- **Plan first.** For every step, first propose your approach (files, functions, data flow) and wait for my approval before writing code.
- **No new dependencies without asking.** The approved list is in the Stack section. If you think another package is needed, explain why and wait.
- **Simple over clever.** Small files, plain functions, clear names, no deep abstractions, no generic "utility frameworks". Prefer 10 readable lines over 3 clever ones.
- **Comment the why, not the what.** Add a short comment where a decision is not obvious (for example a limit, a filter rule, or a prompt rule).
- **Do not guess library APIs.** Library APIs change between versions. Check the installed version and its current documentation before using an API (Next.js, Prisma, Supabase SSR, AI SDK, @atproto/api). If unsure, say so.
- **Never edit `.env*` files and never print secrets.** Tell me which variable to add and I will add it.
- **Do not commit.** When a step is done, suggest a short commit message. I commit myself.
- **After each step**, when I ask, write an explanation to `docs/notes/step-XX.md` (see the template in `PLAN.md`).
- **Tell me when you are not sure**, when something failed, or when you changed your approach. I log these in `DECISIONS.md` for the write-up.

## Stack (approved)

| Area | Choice |
| --- | --- |
| Framework | Next.js (App Router), TypeScript, server actions and route handlers |
| UI | Tailwind CSS + shadcn/ui |
| Database | Supabase Postgres, accessed **only through Prisma** |
| ORM | Prisma 7 with the `@prisma/adapter-pg` driver adapter (schema in `prisma/schema.prisma`, migrations with `prisma migrate`) |
| Auth | Supabase Auth (email + password) with `@supabase/ssr` |
| Bluesky | `@atproto/api` (official client), login with an app password |
| AI | Vercel AI SDK (`ai`) + `@ai-sdk/google` (Gemini free tier), `generateText` with `Output.object` and Zod schemas (`generateObject` is deprecated) |
| Validation | Zod |
| Tests | Vitest |
| Hosting | Vercel, plus one daily Vercel cron job (keep-alive) |

Not used on purpose: Supabase client for data queries (Prisma does that), row-level security logic, Postgres functions, any state library, any second AI provider.

## Product rules (never break these)

1. **The app never writes to Bluesky.** There is no post, reply, like, follow or message call anywhere in the code. The only Bluesky calls are login and `searchPosts`.
2. **A person reviews every lead.** The app copies the final message and opens the original post; the person sends it themselves.
3. **Three levels for every lead:**
   - `normal`: a warm reply to what the person said. No insurance, no prices, no products, no selling.
   - `sensitive` (grief, illness, hard news): a short condolence at most; the reviewer decides whether to send anything.
   - `do_not_contact` (signs of crisis, fundraising, financial hardship, someone clearly struggling): **no draft is written**; the reason is shown instead.
4. **Drafts never repeat private details** from the post (money problems, health, family conflict).
5. **Privacy:** store only post text, author handle, author display name, author DID (the account's permanent id, already part of the post URI), post date and post link. The DID is used only to avoid a second lead for the same person. A lead can be deleted. Test fixtures in the repo use anonymised handles (`user1`, `user2`, ...).
6. **Market:** United States, English (`lang=en`).
7. **Sample data** is written from scratch, uses `.example` handles, and is marked with `platform = "sample"` and `sample-` search ids. Every screen that links to a post must check `isSampleLead`.
8. **No personal contact details** (emails, phone numbers) of anyone in the repository. The repository is public, and git history keeps everything ever committed.

## Architecture

```
src/
  app/
    layout.tsx                         root layout: html, body, Geist font
    globals.css                        theme variables (all colours), shadows, motion
    global-error.tsx                   last safety net when the root layout fails
    (auth)/login/page.tsx              split login page with the brand panel
    (app)/layout.tsx                   signed-in layout, calls requireUser(), counts new leads
    (app)/page.tsx                     new search form + recent searches
    (app)/loading.tsx                  skeleton for the new search page
    (app)/error.tsx                    "could not be loaded" + Try again for signed-in pages
    (app)/not-found.tsx                missing (or another user's) lead or search
    (app)/searches/[id]/page.tsx       funnel + leads of one search
    (app)/searches/[id]/loading.tsx    skeleton for a search
    (app)/leads/page.tsx               inbox with filters
    (app)/leads/loading.tsx            skeleton for the inbox
    (app)/leads/[id]/page.tsx          review screen
    (app)/leads/[id]/loading.tsx       skeleton for the review screen
    api/keep-alive/route.ts            daily cron: one tiny query so Supabase does not pause
  proxy.ts                             refreshes the login session on each request
  actions/
    auth.ts                            signIn, signOut
    search.ts                          runSearch server action (hourly limit, then the pipeline)
    leads.ts                           approve, markContacted, dismiss, regenerate, delete
  lib/
    auth.ts                            requireUser() helper
    prisma.ts                          single Prisma client instance
    limits.ts                          all limits as named constants
    search-limit.ts                    searches per hour per user
    search-status.ts                   shows an old "running" search as failed
    lead-filters.ts                    inbox filters: URL params <-> Prisma where
    review-back-link.ts                where "Back" goes from the review screen
    sample-data.ts                     how demo data is marked: platform "sample", search ids "sample-..."
    format.ts                          dates and "time ago"
    utils.ts                           cn() class name helper
    supabase/server.ts                 server Supabase client (auth only)
    sources/
      types.ts                         SourceAdapter + NormalizedPost + PLATFORM values
      bluesky.ts                       the only adapter for now
    pipeline/
      run-search.ts                    fetch -> filter -> judge -> draft -> save
      draft-leads.ts                   which leads get a draft during a search
      filters.ts                       free code filters (pure functions)
      presets.ts                       first-person phrases per life event
    ai/
      client.ts                        the ONLY file that names the AI provider and model
      judge.ts                         classify a batch of posts
      draft.ts                         write one message
      draft-checks.ts                  banned words, links, length (also used in the browser)
      prompts.ts                       prompt text, kept apart from code
  components/
    ui/                                shadcn/ui: button, input, label, skeleton
    app-nav.tsx                        New search / Leads tabs with the new-lead count
    logo-mark.tsx                      the blue logo tile
    login-form.tsx                     email + password form
    search-form.tsx                    life event, phrases, time window, Run search
    recent-searches.tsx                table of the user's last searches
    search-funnel.tsx                  fetched -> filtered -> sent to AI -> leads
    leads-table.tsx                    leads table (inbox and search page)
    lead-filters.tsx                   inbox filter dropdowns
    lead-review.tsx                    message editor and review actions
    lead-badges.tsx                    colour map + status badge, life-event dot, Sample badge
    level-badge.tsx                    normal / sensitive / do_not_contact badge
    score-bar.tsx                      score as a number and a bar
    select-box.tsx                     native select with its own chevron
    table-styles.ts                    classes shared by the two tables, row stagger
    skeletons.tsx                      skeleton pieces for the loading.tsx files
prisma/schema.prisma
prisma/migrations/                     SQL migrations, applied with prisma migrate
prisma/supabase-ca.crt                 Supabase's public root certificate, so the app can verify the database
prisma.config.ts                       Prisma CLI settings (DIRECT_URL, TLS for the CLI)
vercel.json                            the daily keep-alive cron
scripts/                               small manual scripts (create-demo-user, seed-demo + demo-data, try-bluesky, save-fixtures, judge-fixtures, draft-fixtures)
tests/                                 Vitest tests + fixtures/posts.json, fixtures/labels.json and fixtures/schema.ts
docs/notes/                            step notes, one per step (kept local, listed in .gitignore)
```

The pipeline (each step is a separate, testable function):

1. **Search** Bluesky with first-person phrases, `lang=en`, a `since` date, up to 3 pages of 100.
2. **Free code filters**, in this order: outside time window, already stored, author with a lead in the last 30 days, duplicates, has a link, more than 3 hashtags, then keep newest post per author (last, so a newer post with a link cannot push out the same author's older good post). Max 40 posts continue, newest first; the count before this cap is returned too.
3. **AI judge** in batches of up to 20 posts (`JUDGE_BATCH_SIZE`), so 40 posts take 2 requests: is the author living it, is it recent, life event, score 0 to 100, level, short reason. Drop every result with score < 60, whatever its level.
4. **Drafts** by level (none for `do_not_contact`).
5. **Save** leads and update the search counts.

## Conventions

- `package.json` has `"type": "module"`. Do not remove it: without it, scripts run with tsx crash while loading `@atproto/api`.
- **Every server action and protected route handler starts with `await requireUser()`.** Prisma bypasses row-level security, so this check is the protection. There are two exceptions: `signIn`, and the keep-alive route, which is called by a cron with no signed-in user and is protected by `CRON_SECRET` instead.
- **A lead's ownership is always checked through its search:** every Prisma query that reads or changes leads filters with `where: { search: { userId: user.id } }`. `Lead` has no `userId` column of its own, so a query without this filter would reach other users' leads.
- Validate all user input with Zod at the edge (server action arguments, form data, URL search params).
- **Search ids are plain strings**, not always UUIDs: sample searches use `sample-` ids. Never validate a search id with `z.uuid()`. Lead ids are UUIDs.
- **Platform values come from `PLATFORM` in `src/lib/sources/types.ts`** (`"bluesky" | "sample"`). `Lead.platform` is a plain string in the database, so never write the value out by hand; the constant lets the type check catch a typo.
- AI output is always validated with a Zod schema. Invalid output = log it and skip that batch, never crash the whole search.
- Errors the user can hit (rate limit, Bluesky down, AI limit reached) show a clear message in the UI, never a stack trace.
- Limits live as named constants in one place (for example `MAX_PAGES = 3`, `MAX_POSTS_TO_AI = 40`, `MIN_SCORE = 60`, `MAX_CONCURRENT_AI_CALLS = 3`), each with a comment explaining why.
- `README.md` repeats some of these limits (drafts per search, searches per hour, the fetch and draft time limits, the stale-search minutes, the score cut-off, page and post caps). When one of these constants changes, update the README in the same change.
- Prisma: one client instance in `src/lib/prisma.ts`, reused across hot reloads in development.
- Use the transaction pooler (port 6543) for the app and the session pooler (port 5432) for migrations. The direct database host is IPv6-only.

## Environment variables

| Variable | Used for |
| --- | --- |
| `DATABASE_URL` | Prisma, pooled Supabase connection (app runtime) |
| `DIRECT_URL` | Prisma, Supabase session pooler (migrations and Studio) |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase Auth |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase Auth (older projects call it the anon key) |
| `SUPABASE_SECRET_KEY` | Only in `scripts/` (creating the demo user), never in app code |
| `DEMO_USER_EMAIL`, `DEMO_USER_PASSWORD` | Only in `scripts/`: both in `create-demo-user.ts`, the email also in `seed-demo.ts` |
| `BLUESKY_HANDLE` | Bluesky login |
| `BLUESKY_APP_PASSWORD` | Bluesky login (app password, never the main password) |
| `GOOGLE_GENERATIVE_AI_API_KEY` | Gemini through the AI SDK |
| `AI_MODEL` | Gemini model name, so it can change without code changes |
| `CRON_SECRET` | Protects the keep-alive route |

## Commands

Fill these in during step 1 and keep them correct:

- `npm run dev`
- `npm run build`
- `npm run lint`
- `npm run test`
- `npm run format` (Prettier writes the files) and `npm run format:check` (only checks; Markdown is skipped on purpose)
- `npx next typegen && npx tsc --noEmit` (type check; Next generates the route types, so after adding a route run `next typegen` or a build first)
- `npx prisma migrate dev`
- `npx prisma generate` (run after every migration; Prisma 7 does not do it for you)
- `npx prisma studio`
- `npx prisma migrate deploy` (applies the existing migrations to a new, empty database, without creating new ones)
- `npx tsx --env-file=.env scripts/create-demo-user.ts` (creates the demo login with the secret key; running it again leaves an existing user and password unchanged)
- `npx tsx --env-file=.env scripts/try-bluesky.ts "..."` (scripts run with tsx, so they can use `@/` imports)
- `npx tsx --env-file=.env scripts/save-fixtures.ts` (fetches real posts into a file outside the repository, as material for fixtures; delete that file afterwards)
- `npx tsx --env-file=.env scripts/judge-fixtures.ts` (runs the AI judge twice on `tests/fixtures/` and compares it with the labels; uses the free-tier quota)
- `npx tsx --env-file=.env scripts/seed-demo.ts` (writes to the database: deletes and recreates the sample searches and leads of the demo user; safe to run again. Add `--remove` to delete them only. Run it yourself, never from Claude Code)
- `npx tsx --env-file=.env scripts/draft-fixtures.ts` (prints a draft for every fixture lead that may be contacted, slowly, to stay under 15 requests per minute; uses the free-tier quota)
