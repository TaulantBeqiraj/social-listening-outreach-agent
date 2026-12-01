# Social Listening Outreach Agent

Live app: **https://social-listening-agent-five.vercel.app**

The app finds public Bluesky posts from people going through a life event (a new baby, a new home, the loss of a parent, a new business). It judges which posts are worth a careful, human first message and drafts that message. A team member then reviews it and sends it by hand.

## What it never does

- **It never sends anything.** The code has no post, reply, like, follow or message call. The only Bluesky calls are login and `searchPosts`.
- **A person reviews every message.** The review screen copies the final message and opens the original post. The person sends it themselves, or decides not to.
- **Public data, official API only.** Posts come from Bluesky's public search through the official client (`@atproto/api`). There is no scraping.
- **No selling in drafts.** Drafts never mention insurance, prices or products, and never repeat private details from the post.

## Demo login

The live app has one demo account, because public sign-ups are turned off. Its email and password are sent separately with the submission and are not stored in this repository.

The demo account also includes sample data, so the app has content even if a free-tier limit is reached. Sample leads are made up, use `.example` handles, and carry a **Sample** badge.

## Stack

| Area | Choice |
| --- | --- |
| Framework | Next.js 16 (App Router), TypeScript, server actions |
| UI | Tailwind CSS 4 + shadcn/ui |
| Database | Supabase Postgres, accessed only through Prisma 7 (`@prisma/adapter-pg`) |
| Auth | Supabase Auth (email + password) with `@supabase/ssr` |
| Bluesky | `@atproto/api`, login with an app password |
| AI | Vercel AI SDK + `@ai-sdk/google` (Gemini, free tier) |
| Validation | Zod |
| Tests | Vitest |
| Hosting | Vercel, plus one daily cron job |

## How it works

1. **Search.** You choose a life event preset (which fills in tested first-person phrases such as "we just bought a house") or type your own keywords, and a time window of 7, 14 or 30 days. Each phrase is searched in quotes on Bluesky, in English, up to 3 pages of 100 posts.
2. **Free filters (code, no AI).** In order, the filters remove posts that are:
   - outside the time window
   - already stored as a lead
   - from an author who already had a lead in the last 30 days
   - duplicates
   - posts with a link
   - posts with more than 3 hashtags

   Then only the newest post per author is kept. At most 40 posts, newest first, go on to the AI.
3. **AI judge.** Gemini reads the posts in batches of up to 20. For each one it answers: is the author living the event, is it recent, which life event, a score from 0 to 100, a level and a short reason. Results under 60 are dropped. Only the post text and date are sent to the model, never the handle or name.
4. **Levels.**
   - `normal`: a warm reply to what the person said.
   - `sensitive` (grief, illness, hard news): a short condolence at most. The reviewer decides whether to send anything.
   - `do_not_contact` (crisis, fundraising, financial hardship): no draft is written, and the screen shows the reason.
5. **Drafts.** The AI writes a draft for the 12 highest-scoring leads that may be contacted. The code rejects drafts with selling words, links, @mentions or hashtags, and drafts over 300 characters. Leads without a draft can get one later with **Regenerate**.
6. **Review.** The inbox lists leads with filters for status, life event, level and score. On the review screen a person edits the message, then uses **Copy message and open post**, **Mark contacted**, **Dismiss** or **Delete**. Dismiss remembers the post so it never comes back. Delete removes it completely.

## Free-tier limits and how the app stays within them

| Service | Limit | How the app stays within it |
| --- | --- | --- |
| Gemini | 15 requests per minute, 500 per day (checked in Google AI Studio on 28 Nov 2026; Google can change them) | One search makes at most about 14 requests: 2 judge batches plus 12 drafts. At most 3 AI calls run at once. A rate-limit error is retried once, and a failed batch is skipped without stopping the search. Each user can start 10 searches per hour. |
| Vercel Hobby | 300 seconds per function | Bluesky fetching stops after 60 seconds, and no new drafts start after 30 seconds. A search still "running" after 6 minutes is shown as failed. |
| Supabase Free | The project pauses after about a week of low activity | A daily Vercel cron calls `/api/keep-alive`, which runs one tiny query. |
| Bluesky | Public search rate limits | Phrases are searched one after another, with at most 3 pages each. |

All limits are named constants in [`src/lib/limits.ts`](src/lib/limits.ts), each with a comment explaining why.

## Local setup

You need Node.js 24 (see `.nvmrc`), a Supabase project, a Gemini API key and a Bluesky account.

1. **Clone and install.**
   ```bash
   git clone <this repository>
   cd social-listening-outreach-agent
   npm install
   ```
   `npm install` also runs `prisma generate`.
2. **Create a Supabase project** (a US region fits the US market).
   - In Authentication settings, turn off public sign-ups.
   - In the project settings, turn off the Data API. The tables have no row-level security, and all data access goes through Prisma on the server (see `DECISIONS.md`).
3. **Get the other keys.**
   - A Gemini API key from Google AI Studio.
   - A Bluesky app password (Settings → Privacy and security → App passwords). Never use the main password.
4. **Create `.env`.** Copy `.env.example` to `.env` and fill in every value (see the next section).
5. **Create the tables.**
   ```bash
   npx prisma migrate deploy
   ```
6. **Create the demo login.**
   ```bash
   npx tsx --env-file=.env scripts/create-demo-user.ts
   ```
7. **Optional: add sample data** for the demo user.
   ```bash
   npx tsx --env-file=.env scripts/seed-demo.ts
   ```
8. **Start the app** and sign in at http://localhost:3000.
   ```bash
   npm run dev
   ```

To deploy on Vercel, add the same environment variables in the Vercel project. The cron job in `vercel.json` is picked up automatically.

## Environment variables

All are listed, with empty values, in [`.env.example`](.env.example).

| Variable | What it is for |
| --- | --- |
| `DATABASE_URL` | Supabase transaction pooler (port 6543), used by the app through Prisma |
| `DIRECT_URL` | Supabase session pooler (port 5432), used for migrations and Prisma Studio |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL, for login |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase publishable key, for login (older projects call it the anon key) |
| `SUPABASE_SECRET_KEY` | Supabase secret key, only used by the scripts that create the demo user and the sample data, never by the app |
| `DEMO_USER_EMAIL` | Email of the demo login, read by the scripts |
| `DEMO_USER_PASSWORD` | Password of the demo login, read only by `create-demo-user.ts`. Use a long random one |
| `BLUESKY_HANDLE` | Bluesky account the app searches with |
| `BLUESKY_APP_PASSWORD` | Bluesky app password for that account |
| `GOOGLE_GENERATIVE_AI_API_KEY` | Gemini API key |
| `AI_MODEL` | Gemini model name, so it can change without a code change |
| `CRON_SECRET` | Shared secret that protects the keep-alive route |

The direct Supabase database host only has an IPv6 address, so use the two pooler URLs.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the development server |
| `npm run build` | Production build |
| `npm run start` | Runs the production build |
| `npm run lint` | ESLint |
| `npm run test` | Vitest tests (no database or network needed) |
| `npm run format` / `npm run format:check` | Formats the code with Prettier, or only checks it |
| `npx next typegen && npx tsc --noEmit` | Type check |
| `npx prisma migrate deploy` | Applies the existing migrations to a database |
| `npx prisma migrate dev` | Creates and applies a new migration after a schema change |
| `npx prisma generate` | Rebuilds the Prisma client (run after every migration) |
| `npx prisma studio` | Browses the database |
| `npx tsx --env-file=.env scripts/create-demo-user.ts` | Creates the demo login. Running it again changes nothing |
| `npx tsx --env-file=.env scripts/seed-demo.ts` | Writes to the database: deletes and recreates the demo user's sample searches and leads. Safe to run again |
| `npx tsx --env-file=.env scripts/seed-demo.ts --remove` | Deletes only the sample data |
| `npx tsx --env-file=.env scripts/try-bluesky.ts "we just had a baby"` | Prints Bluesky search results for one phrase |
| `npx tsx --env-file=.env scripts/judge-fixtures.ts` | Runs the AI judge on the test posts and compares it with the hand labels (uses the AI quota) |
| `npx tsx --env-file=.env scripts/draft-fixtures.ts` | Prints a draft for each test lead that may be contacted (uses the AI quota) |
| `npx tsx --env-file=.env scripts/save-fixtures.ts` | Fetches real posts into a file outside the repository, as material for new test posts. Delete that file afterwards |

## Known limitations

- **One source.** Only Bluesky has a free, official search API. It leans toward tech and media, so there are few posts about everyday life events, and new-business searches often find nothing.
- **Drafts need a human.** The draft prompt reduces, but does not remove, invented details and feelings the person never wrote. The review step is the safeguard.
- **Free-tier AI.** Scores vary slightly between runs. Two searches within a minute can hit the rate limit, and the free tier may use requests to improve Google's products (only the post text and date are sent).
- **No background jobs.** A search runs inside one server function, up to 5 minutes. If the function is stopped, the search is shown as failed after 6 minutes.
- **Single team view.** Each user sees only their own searches and leads. A post can only be one lead in the whole database, so a second user would not see posts another user already has.
- **Prisma CLI TLS.** The app verifies the database certificate, but the Prisma CLI (migrations and Studio) connects encrypted without verifying it. Run those from a trusted network.
- **Dependencies.** `npm audit` reports 8 high warnings, inside the Prisma CLI and the Bluesky client. The only fixes are forced downgrades. Details are in `DECISIONS.md`.
- **Times in UTC.** Pages are rendered on the server, so times are shown in UTC.

## More

- [DECISIONS.md](DECISIONS.md): every decision and its trade-offs, the judge's measured accuracy, and where AI helped or got things wrong.
- [PLAN.md](PLAN.md): the step-by-step build plan.
- [CLAUDE.md](CLAUDE.md): the architecture, the conventions and the product rules.
