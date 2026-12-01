# Build plan

Work through the steps in order, one per Claude Code session. Tick a step only when its "Done when" check passes and the code is committed.

## How to run each step

**1. Start** (new session, or `/clear`), in plan mode:

> Read CLAUDE.md and PLAN.md. We are on step XX. Propose how you will do it: which files you will create or change, the main functions, and anything you are unsure about. Do not write code yet.

**2. Review the plan.** Ask about anything unclear. Push back on extra libraries, extra files or features outside the step. Then approve.

**3. Implement.** Read each change before accepting it. Do not use auto-accept for the whole step.

**4. Explain** (when the step works):

> Write `docs/notes/step-XX.md` documenting this step. Use these headings: What this step does (2 to 3 sentences). Files (each file and its job, one line each). How it works (the flow in order, in plain words). Why it is built this way (decisions and the alternatives we did not choose). What could break, and how to notice. An example of a small change, and exactly where it would be made.

Read the notes and make sure you understand every part before moving on.

**5. Commit** with a short, clear message. Add any decision or AI mistake to `DECISIONS.md`.

**6. Try a small change** yourself: make the example change from the notes, see it work, then undo it with `git checkout .`.

---

## Saturday 28 November: foundation

### Step 00: Accounts and keys (by hand, no Claude Code)

- [ ] Create a public GitHub repository and clone it.
- [ ] Create a Supabase project in a US East region. Save the database password.
- [ ] In Supabase Auth settings, turn off public sign-ups.
- [ ] Create a Gemini API key in Google AI Studio. Check the current free-tier limits and the current free model name.
- [ ] Bluesky account and app password (already done).
- [ ] Put these three files (`CLAUDE.md`, `PLAN.md`, `DECISIONS.md`) in the repository and commit them.

**Done when:** all keys are saved privately and the three files are on GitHub.

### Step 01: Project setup and first deploy

Create the Next.js app (TypeScript, Tailwind, App Router, `src/` folder, ESLint), add shadcn/ui, Prettier and Vitest. Add `.env.example` with every variable from CLAUDE.md and empty values. Make sure `.env*` (except `.env.example`) and `docs/notes/` are in `.gitignore`. Fill in the Commands section of CLAUDE.md. Connect the repository to Vercel and deploy.

**Done when:** the live Vercel URL shows a placeholder page, and `npm run build`, `npm run lint` and `npm run test` all pass locally.

### Step 02: Prisma and the database schema

Add Prisma, connect it to Supabase (pooled `DATABASE_URL` for the app, `DIRECT_URL` for migrations), and create `src/lib/prisma.ts`. Write the schema:

- enums: `LifeEvent` (new_baby, new_home, loss_of_parent, new_business, other), `Level` (normal, sensitive, do_not_contact), `LeadStatus` (new, approved, contacted, dismissed), `SearchStatus` (running, done, failed)
- `Search`: id, userId (Supabase auth user id), keywords (string[]), lifeEvent (optional), sinceDays, status, fetchedCount, filteredCount, leadCount, error (optional), createdAt
- `Lead`: id, searchId, platform, postUri, postUrl, authorHandle, authorName (optional), text, postedAt, lifeEvent, score, level, reason, suggestedMessage (optional), finalMessage (optional), status, reviewedBy (optional), reviewedAt (optional), createdAt, updatedAt; unique on (platform, postUri); deleting a search deletes its leads

Run the first migration. Add the same environment variables in Vercel.

**Done when:** the tables appear in Supabase and in Prisma Studio, and the deployed app still builds.

### Step 03: Login with Supabase Auth

Add the `@supabase/ssr` server client (auth only; no browser client, login runs in server actions), the session refresh in the Next.js middleware or proxy file (check which name the installed Next.js version uses), a login page, a sign-out button, and `requireUser()` in `src/lib/auth.ts`. Everything under `(app)` requires a signed-in user. Add `scripts/create-demo-user.ts` that creates the demo user with the secret key.

**Done when:** on the live app, a signed-out visitor is sent to `/login`, the demo user can sign in and out, and a wrong password shows a clear message.

### Step 04: Keep-alive cron

Add `api/keep-alive/route.ts`, protected by `CRON_SECRET`, that runs one tiny Prisma query. Add a daily cron in `vercel.json`. Explain in a comment why it exists (free Supabase projects pause after about a week of low activity).

**Done when:** the cron job appears in the Vercel dashboard, the route returns OK with the secret and 401 without it.

### Step 05: Bluesky source adapter

Write `src/lib/sources/types.ts` (`NormalizedPost`, `SourceAdapter`) and `src/lib/sources/bluesky.ts`: log in with the app password, reuse the session, call `searchPosts` with `q`, `lang`, `since`, `limit`, and follow the `cursor` up to a page limit. Build the post URL as `https://bsky.app/profile/<handle>/post/<rkey>`. Fill `hasLink` and `hashtagCount`. Add `scripts/try-bluesky.ts` that prints normalized posts for one phrase.

**Done when:** `scripts/try-bluesky.ts "we just had a baby"` prints recent English posts with working links.

---

## Sunday 29 November: the pipeline

### Step 06: Free code filters and tests

Write pure functions in `src/lib/pipeline/filters.ts`, applied in this order: time window, remove already-stored URIs, remove duplicates, remove posts with links, remove posts with more than 3 hashtags, keep newest post per author, cap at `MAX_POSTS_TO_AI` (newest first). Authors are told apart by `authorId` (the Bluesky DID), which is stored with each lead since step 10. `applyFilters` runs them all and also returns the count before the cap. Write Vitest tests for every filter, using small made-up posts.

**Done when:** `npm run test` passes, each filter has at least one test for "kept" and one for "removed", and a test shows that a newest post with a link does not remove an older good post by the same author.

### Step 07: Life-event presets

Write `src/lib/pipeline/presets.ts` with first-person phrases per life event:

- new_baby: "we just had a baby", "I just had a baby", "my wife gave birth"
- new_home: "we bought a house", "we just bought a house", "moved into our new home", "closed on our house", "got the keys to our new home", "we're homeowners"
- loss_of_parent: "my dad passed away", "my mom passed away", "lost my father", "lost my mother"
- new_business: "I started my own business", "I started a business" (weak), "I opened my own business" (weak)

**Done when:** a preset returns its phrases, with a short test.

### Step 08: AI client and the judge

Write `src/lib/ai/client.ts` (the only place that names the provider and reads `AI_MODEL`), the judge prompt in `prompts.ts`, and `judge.ts`, which sends a batch of posts and returns one result per post, validated with this Zod shape: uri, isAuthorLivingIt, isRecent, lifeEvent, score (0 to 100), level, reason (max 240 characters). The prompt must explain the three levels exactly as in CLAUDE.md, with short examples: a post about a friend's baby (not a lead), a recent personal loss (sensitive), a fundraising or crisis post (do_not_contact). Add `scripts/judge-fixtures.ts`, which runs the judge on a few made-up posts written inside the script: a friend's baby, a recent personal loss, a fundraising post and an ad. It switches to the fixture file in step 09.

Free-tier limits for the Gemini model (checked in Google AI Studio): 15 requests per minute, 250,000 input tokens per minute and 500 requests per day, per project. Put the AI limits in the same constants file as the other limits (`MAX_CONCURRENT_AI_CALLS = 3`) and wrap every AI call in one helper in `client.ts`: if Gemini answers with a rate-limit error (HTTP 429), wait a few seconds and retry once; if it still fails, return an error the caller can handle instead of throwing.

**Done when:** running the script on its made-up posts gives sensible results, invalid AI output is skipped without crashing, and a simulated 429 is retried once.

### Step 09: Measure the judge

First make the fixtures: `scripts/save-fixtures.ts` fetches real posts with the preset phrases (run with `--env-file=.env`) and writes the raw file outside the repository. Reword the text of about 40 of them into `tests/fixtures/posts.json`, with anonymised handles, names, URIs and links, then delete the raw file. Raw posts are never written to a file in the repository: the repository is public, and the exact text of a post can be searched to find its author. Add the script to CLAUDE.md.

Then label the 40 fixture posts by hand in `tests/fixtures/labels.json` (lead or not, and the level). Switch `scripts/judge-fixtures.ts` to the fixture file and extend it to compare the AI's answers with the labels and print how many match. Improve the prompt once if needed, and measure again.

**Done when:** the results (before and after a prompt change, or one result and the reason for no change) are written in `DECISIONS.md`. These numbers go in the write-up.

### Step 10: The search pipeline

Write `src/lib/pipeline/run-search.ts` and the `runSearch` server action: validate input, create the `Search` row, fetch, filter, judge in batches, save leads, update the counts, set the status to done or failed with a clear error. Respect the limits and the platform's rate-limit errors. Set the route's maximum duration if needed (check Vercel's current limit for the Hobby plan).

Quoting: preset phrases are stored without quotes and are quoted in exactly one place, in this step. Hashtags the user types stay as typed, and multi-word keywords are quoted. The plan for this step decides the details.

Search time: every phrase is its own search of up to `MAX_PAGES` requests, so the number of phrases adds to the search time (the largest preset, new_home, has 6). The plan for this step must check the total time of a search, including the AI calls, against Vercel's function limit.

Which results become leads: one rule for every level: drop a result with a score under `MIN_SCORE` (60).

Missing model: `getModel()` can throw when `AI_MODEL` is missing, so the pipeline must catch it and mark the search as failed with a readable error.

No posts: the pipeline must not call the judge when no posts pass the filters, and finishes the search with zero leads.

`filteredCount` is `countBeforeCap` (the posts that passed the free filters, before the cap). The Search row also stores `unreadableCount`, `sentToAiCount` and `judgedCount`.

Repeat authors: skip authors who already have a lead from the last `AUTHOR_COOLDOWN_DAYS` days (add the named constant `AUTHOR_COOLDOWN_DAYS = 30` to `src/lib/limits.ts`), whatever its status (new, approved, contacted or dismissed). Do not match by `authorHandle`, because every broken account has the handle `handle.invalid` and one lead would block all of them. Instead, add an `authorId` column (the Bluesky DID) to the `Lead` model, with a small migration, and match on that. When this is built, it needs one line in `DECISIONS.md`: a person must not get a second lead within 30 days, even if they dismissed the first one.

**Done when:** running a search from a temporary test button saves leads in the database with correct counts, and a failure (for example a wrong Bluesky password) marks the search as failed with a readable error.

- [x] When the `authorId` column is added, also update: the privacy rule in `CLAUDE.md` (add the author's DID, which is already inside `postUri`), the comment in `types.ts` that says `authorId` has no database column, and the sentence in step 06 of this file that says the same.

---

## Monday 30 November: messages and screens

### UI style (blue prototype, from step 16)

The screens follow `docs/design/Prototype.dc.html` (the blue version B), built with shadcn/ui, Geist font and Tailwind. It replaced the neutral near-black style of steps 12 to 15. The four earlier mockups still define the layout of each screen.

- Page background `#f5f6fa`, cards and inputs white `#ffffff`, borders `#e2e8f0`, soft dividers `#f1f5f9`. Text fields that hold content (phrases, message) `#fbfcfe`.
- Text: main `#0f172a`, secondary `#475569`, muted `#64748b`. Body size 14px, line height 1.5. Page titles 30px, semibold, letter spacing -0.02em.
- Primary blue `#3b6fb6`, hover `#325f9c`, with a soft blue shadow on primary buttons. Soft blue `#eef3fa` with text `#24497a` for the selected nav tab, phrase chips, the "New" status and the score track. Secondary buttons are white with a `#e2e8f0` border. Text links are blue, `#24497a` on hover.
- Cards: 1px `#e2e8f0` border **and** a soft shadow (`0 1px 2px` + `0 4px 16px`, slate at 4 to 6%), 14px corners. Buttons and inputs 8 to 10px, badges and pills fully rounded. The header is sticky, white at 85% with a blur and a light shadow.
- Clickable pills and cards lift by 1px on hover with a deeper shadow. Buttons darken on hover and shrink to 98% when pressed; they do not lift.
- Navigation: tabs 36px high, 8px corners. Selected: `#eef3fa` background, `#24497a` text, semibold. Others: `#475569` text, a `#f1f5f9` background on hover. Leads shows a small blue badge with the number of new leads.
- Level badges: normal green (`#dcfce7`, `#166534`), sensitive amber (`#fef3c7`, `#92400e`), do_not_contact red (`#fee2e2`, `#991b1b`).
- Status badges: New soft blue (`#eef3fa`, `#24497a`), Approved green (`#ecfdf5`, `#065f46`), Contacted grey (`#f1f5f9`, `#334155`), Dismissed grey with muted text. Searches: Done green, Running soft blue, Failed red.
- Life events: New baby `#db2777`, New home `#0d9488`, Loss of a parent `#7c3aed`, New business `#059669`, Other and Custom `#64748b`. Used for dots, borders and tints only, with dark text: the teal and green are below WCAG AA as small text.
- Scores: the number with a bar on a `#eef3fa` track, filled blue (grey for do_not_contact). Small (56px) in tables, full width on the review page.
- Dropdowns: native `<select>` with the arrow hidden and a chevron 12px from the right, matching the 12px text padding on the left.
- Login: two columns from tablet width, a navy `#1e3354` brand panel on the left and the form card on the right. On a phone only the logo and the form.
- Motion: pages fade in and rise 10px (0.38s); table rows follow 40ms apart (first 6 rows); score bars grow in. Loading screens use the shadcn Skeleton with a shimmer. All of it stops under `prefers-reduced-motion`.
- Keep the layout of the four mockups: new search, leads inbox, lead review, and lead review for do_not_contact (reason instead of a message, only Dismiss and Delete).

Map these colours to the shadcn theme variables in `globals.css` instead of hard-coding them in each component. The life-event and status colours are mapped once, in `src/components/lead-badges.tsx`.

### Step 11: Message drafts

Write the draft prompt and `src/lib/ai/draft.ts`. Rules: reply to what the person actually said, warm and short (2 to 3 sentences), no insurance, prices, products or links, no private details from the post, no fake claims of a personal connection. `sensitive` = a short condolence only. `do_not_contact` = never called. Draft only leads with score of at least `MIN_SCORE`. Generate drafts with at most `MAX_CONCURRENT_AI_CALLS` at the same time. That alone does not keep a search under the limit of 15 requests per minute, because it limits calls running at once, not calls started per minute. So one search drafts only the `MAX_DRAFTS_PER_SEARCH` (12) highest-scoring leads: with 2 judge requests that is 14. The others are saved without a draft. If a draft still fails after the retry from step 08, save the lead without a draft and let the review screen show a Regenerate button instead of failing the whole search. Add the `regenerate` action.

**Done when:** you have read 20 drafts and none of them sells or repeats private details. Note one bad draft and how you fixed it in `DECISIONS.md`.

### Step 12: New search page

Build `(app)/page.tsx`: keywords or hashtags input, optional life-event preset (fills the phrases), time window, a submit button with a loading state, and the list of recent searches. Remove the temporary test button from step 10.

**Done when:** a search can be started from the page and you land on its result page.

### Step 13: Search result page

Build `(app)/searches/[id]/page.tsx`: the funnel (fetched, passed the filters, sent to the AI, leads) and the list of its leads with level badges and scores.

**Done when:** the numbers match the database and each lead opens its review page.

### Step 14: Leads inbox

Build `(app)/leads/page.tsx`: all leads, newest first, filters for status, life event, level and minimum score (in the URL search params so they survive a refresh).

**Done when:** each filter works alone and together.

### Step 15: Lead review screen

Build `(app)/leads/[id]/page.tsx`: the post as written with a link to the original, the AI reason, the level badge, and the editable message. Actions: Copy and open post (copies `finalMessage`, opens the post, sets status to approved), Mark as contacted, Dismiss, Regenerate, Delete. `do_not_contact` shows the reason instead of a message, with only Dismiss and Delete. `sensitive` shows a warning above the message. Add a short note about Bluesky's community guidelines on spam, with a link.

The back link returns to where the user came from: the leads inbox (with its filters) or the search result page.

Regenerate clears `finalMessage`, so the screen must ask for confirmation before regenerating whenever `finalMessage` is not empty. A person's edit is never lost silently. Regenerating an `approved` lead also sets it back to `new`, because nobody has reviewed the new message, and the screen must tell the user this.

**Done when:** every action works and updates the status, reviewedBy and reviewedAt correctly.

---

## Tuesday 1 December: polish and write-up

### Step 16: Polish and limits

Loading states, empty states and error messages on every page. A simple per-user limit on searches per hour with a clear message. Check the layout on a phone.

**Done when:** you have clicked through the whole app on the live URL as a first-time visitor using the demo login, and nothing looks broken or confusing.

### Step 17: Demo data

`scripts/seed-demo.ts` adds a realistic set of leads (written by you, not copied from real people), at least one of each level, so the app has content even if a free-tier limit is reached during their testing.

**Done when:** the script can be run safely more than once.

### Step 18: README and final checks

README: what the app does, the stack, setup steps, environment variables, how to run the tests, the demo login, and the main decisions in short. Then test the deployed app from start to finish one more time.

**Done when:** someone could clone the repository and run it from the README alone.

### Write-up (outside Claude Code)

One page, from `DECISIONS.md`: the decisions and why, what you would build next with another month, and where AI helped and where it got things wrong. Export it as a PDF.

---

## Wednesday 2 December: video and submission

- [ ] Record the demo video (under 5 minutes) and upload it as unlisted.
- [ ] Final check of the live app, the repository and the commit history.
- [ ] Send the submission email to the recipients and with the subject given in the task email (kept out of this public repository), with the app link, repository link, video link, the demo login, and the write-up PDF attached. Send it in the afternoon, not near midnight.

---

## Progress

- [x] 00 Accounts and keys
- [x] 01 Project setup and first deploy
- [x] 02 Prisma and schema
- [x] 03 Login
- [x] 04 Keep-alive cron
- [x] 05 Bluesky adapter
- [x] 06 Filters and tests
- [x] 07 Presets
- [x] 08 AI judge
- [x] 09 Measure the judge
- [x] 10 Search pipeline
- [x] 11 Message drafts
- [x] 12 New search page
- [x] 13 Search result page
- [x] 14 Leads inbox
- [x] 15 Lead review screen
- [x] 16 Polish and limits
- [x] 17 Demo data
- [x] 18 README and final checks
