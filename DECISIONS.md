# Decisions and AI log

Running notes for the one-page write-up. Add an entry whenever a real choice is made or the AI gets something wrong. Keep each entry to a few lines.

## Decisions

### Bluesky as the only data source (27 Nov)
- **Decision:** Use Bluesky through its official API, behind a `SourceAdapter` interface so more platforms can be added as one new file.
- **Why:** Reddit closed self-service API access in November 2025 and new requests are mostly refused; X charges for search; Facebook, Instagram and LinkedIn have no keyword search API. Bluesky is free and official. The company confirmed this plan.
- **Trade-off:** Bluesky is smaller and leans toward tech and media, so there are fewer posts about everyday life events.

### First-person phrases instead of plain keywords (27 Nov)
- **Decision:** Life-event presets use phrases like "we just had a baby" instead of "new baby".
- **Why:** Manual tests on 27 Nov: "new baby" gave about 1 useful post in 22 (mostly ads and news). "just had a baby" gave 2 clear leads in 25, with no ads, but most posts were about someone else's baby. "my dad passed away" gave about 8 recent losses in 25.

### Three levels instead of yes or no (27 Nov)
- **Decision:** Every lead is `normal`, `sensitive` or `do_not_contact`.
- **Why:** The "my dad passed away" test returned posts written hours after a death, a GoFundMe for a funeral trip, and one person in serious financial and emotional distress. A sales tool must not suggest outreach to these people. `do_not_contact` gets no draft at all.

### The app never sends anything (27 Nov)
- **Decision:** The app copies the message and opens the post; the person sends it themselves. There is no write call to Bluesky in the code.
- **Why:** The brief's rule that a person reviews every message, and each platform's rules against spam. Confirmed by the company.

### Free tiers and own keys (27 Nov)
- **Decision:** Free tiers only (Bluesky, Gemini, Supabase, Vercel), with limits per search and cheap code filters before any AI call.
- **Why:** The company does not provide API keys. Free AI tiers have request limits, so the cheap filters protect them.
- **Note:** On free tiers, the AI provider may use requests to improve its products. The posts are public, but production would use a paid tier.

### Prisma + Supabase (27 Nov)
- **Decision:** Supabase for the database and login, Prisma for all data access, Supabase Auth for sign-in.
- **Why:** One product gives database and auth; Prisma keeps the whole data model in one readable schema and all logic in TypeScript, which is easier to explain and change than SQL functions and row-level security rules. Both are widely used in Next.js projects.
- **Consequence:** Prisma bypasses row-level security, so every server action starts with `requireUser()`.
- **Consequence:** Free Supabase projects pause after about a week of low activity, so a daily Vercel cron job runs one small query (`/api/keep-alive`).

### Market: United States, English (27 Nov)
- **Decision:** Search with `lang=en`; messages written for a US audience.
- **Why:** Confirmed by the company.

### Supabase Data API turned off, no row-level security (29 Nov)
- **Decision:** The Data API is turned off in the Supabase project settings (confirmed in the dashboard). Row-level security is not added to the migration.
- **Why:** Tables created by Prisma have no row-level security, and the publishable key is visible in the browser. With the Data API off, the tables cannot be reached from the browser, so RLS is not needed for that. All data access goes through Prisma on the server. Login is a separate service and is not affected.
- **Consequence:** This is a dashboard setting, not code. A new Supabase project must have it turned off by hand, and turning it back on would need the tables to be protected first.

### Dismiss remembers a post, Delete forgets it (29 Nov)
- **Decision:** A deleted lead is removed completely. Nothing records that it existed.
- **Why:** Privacy: a person who asks to be removed, or a reviewer who wants a post gone, gets it gone.
- **Consequence:** A later search can find a deleted post again. "Dismiss" is the action that stops a post from coming back: step 10 must skip posts that already exist as leads, including dismissed ones (the "already stored" filter).

### Stay on Prisma 7.10.1, audit warnings left open (29 Nov)
- **Decision:** Keep Prisma 7.10.1 and do not apply the `npm audit` fix or the suggested update.
- **Why:** The offered audit fix downgrades Prisma to 6, and the suggested update, 8.0.0-rc.36, is a release candidate.

### Database TLS: app verified, Prisma CLI not (29 Nov)
- **Decision:** The app verifies the database server against Supabase's CA certificate (`prisma/supabase-ca.crt`). The Prisma CLI uses `sslaccept=accept_invalid_certs` (set only in `prisma.config.ts`): encrypted but unverified.
- **Why:** With verification on, the CLI on macOS rejected the real certificate (`P1011`), while the app's driver accepted it. The likely cause is Apple's certificate rules (an inference, not tested).
- **Known weakness:** Someone able to intercept the network during a CLI command could pose as the database. This includes Prisma Studio, which uses a different driver that ignores `sslaccept` and does not check the certificate with `sslmode=require`.
- **Mitigation:** Run migrations and Studio only from a trusted network.
- **Fix:** Run migrations from a Linux CI job, with verification turned back on. Not tried yet.

### getClaims() for the login check (29 Nov)
- **Decision:** Check sessions with `getClaims()`, not `getUser()`. A deleted user could keep access until the token expires (an hour by default), which is acceptable for a small team tool with sign-ups turned off; `getUser()` would add a network call to every check.

### Session refresh in the proxy, redirect in requireUser() (29 Nov)
- **Decision:** `src/proxy.ts` only refreshes the login session. The redirect to `/login` happens in `requireUser()`, and every protected page calls `requireUser()` itself, not only the layout. There is no browser Supabase client, because login and logout are server actions.
- **Why:** One place for the redirect is easier to explain, and it does not block the cron route in step 04. Next.js layouts do not run again on client-side navigation, so a check only in the layout could be skipped. A browser client would be code that nothing uses.
- **Consequence:** A new protected page must call `requireUser()` first, or it is open to anyone.

### Sign out only the current browser (29 Nov)
- **Decision:** `signOut` uses `scope: 'local'`.
- **Why:** The default signs out every session of the user. The demo account is shared, so one reviewer logging out would log out the others.

### No sign-ups, demo user created by a script (29 Nov)
- **Decision:** Public sign-ups are turned off in Supabase. The one demo user is created by `scripts/create-demo-user.ts` with the secret key, and running the script again leaves the existing user and password unchanged.
- **Why:** The app is for a small team, and anyone creating an account would be able to read the leads. The secret key is only used in the script, never in app code.
- **Note:** The demo password is only in `.env` and is sent to the company in the submission email, not stored in the repo.

### One keep-alive query per day (29 Nov)
- **Decision:** The cron runs one small query once a day.
- **Why:** The Supabase docs give no exact activity threshold for pausing a free project. One run a day is the simple plan.
- **Consequence:** It may not be enough. I rely on Supabase's warning email, sent before a pause.

### Bluesky app password login (29 Nov)
- **Decision:** The server logs in to Bluesky with one app password. The `@atproto/api` README marks this method as deprecated in favour of OAuth.
- **Why:** OAuth is meant for apps that act on behalf of many users, who each sign in and give permission. This app has one server-side account that only reads public posts and never writes to Bluesky, so there is no user to authorize. An app password can be revoked at any time and cannot change the account's settings.
- **Trade-off:** The README suggests the method may be removed in the future. If the app grew to act for other accounts, OAuth would be the right choice.

### Search the exact phrase, in quotes (29 Nov)
- **Decision:** Life-event phrases are searched with quotes around them.
- **Why:** Live test, last 30 days. `my dad passed away`: quoted, 84 of 85 posts contained the phrase; unquoted, 71 of 299. `we just had a baby`: quoted, 6 of 6; unquoted, 6 of 144, and the rest mostly matched scattered words.
- **Trade-off:** Fewer posts, and other wordings are missed, so each life event needs several phrases. Containing the phrase does not make a post a lead; the AI judge still decides that.

### `"type": "module"` in package.json (29 Nov)
- **Decision:** The project is declared as ES modules.
- **Why:** Without it, tsx loaded the scripts as CommonJS, and they crashed on a dependency of `@atproto/api` (`multiformats`) that only allows `import`.

### Quoted phrases are precise but sparse (29 Nov)
- **Finding:** `"we just had a baby"` found 6 posts in 30 days.
- **Consequence:** Each life event needs several phrases and a wide time window.

### Filter order: newest post per author comes after links and hashtags (29 Nov)
- **Decision:** The free filters run in this order: time window, already stored, duplicates, links, too many hashtags, newest post per author, cap at 40. Step 10 added "author with a lead in the last 30 days" right after "already stored" (see "No second lead for a person within 30 days").
- **Why:** If "newest per author" ran first, an author whose newest post has a link would lose their older, good post as well. Running it after the link and hashtag filters keeps the best post that is still usable. Two tests prove the order matters.
- **Consequence:** Authors are identified by the Bluesky DID, not the handle, because broken accounts all share the handle `handle.invalid` and would be merged into one person.

### Preset phrases chosen from live counts (29 Nov)
- **Decision:** Each life event has a preset of tested phrases. A phrase was kept for usable volume and low noise.
- **Method:** Quoted searches over 30 days. The numbers are posts found / posts that passed the free filters. Noise is a rough share from at most 10 posts: how many are about the author's own, recent event. Loss-of-parent posts were only counted, not read. No post text was saved to the repository.
- **Kept, new_baby:** "we just had a baby" 6/6 (about 3 of 6), "I just had a baby" 3/3 (2 of 3), "my wife gave birth" 8/7 (1 of 7).
- **Kept, new_home:** "we bought a house" 42/36 (3 of 10), "we just bought a house" 4/4 (3 of 4), "moved into our new home" 8/6 (3 of 6), "closed on our house" 2/1, "got the keys to our new home" 1/1, "we're homeowners" 2/1 (the last three: 1 of 1).
- **Kept, loss_of_parent (noise not checked):** "my dad passed away" 85/74, "my mom passed away" 70/59, "lost my father" 42/34, "lost my mother" 53/43.
- **Kept, new_business:** "I started my own business" 4/3 (1 of 3). Weak, kept because there is little else: "I started a business" 12/10 (1 of 10), "I opened my own business" 1/1 (0 of 1).
- **Dropped, noise:** "we're expecting" 294/239 (0 of 10; weather and other things expected), "welcome to the world" 288/204 (0 of 10), "first-time homeowner" 10/9 (2 of 9; policy and ads). The straight and curly apostrophe returned the same 294 posts for "we're expecting".
- **Dropped, old events or someone else's:** "our daughter was born" 16/16 and "our son was born" 19/16 (0 of 10 each, mostly years ago), "our baby was born" 2/2, "we bought our first home" 2/2, "just became a dad" 3/3, "my new small business" 1/1, "I started my own company" 2/1, "quit my job to start" 1/1, "I quit my job to start" 1/1.
- **Dropped, nothing to use:** "we welcomed our baby", "we welcomed our daughter", "we welcomed our son", "I'm a new dad", "I'm a new mom", "just became a mom", "just bought our first home", "we're first-time homebuyers", "just launched my business", "I just started my own business", "I just started a business", "I just opened my own", "I launched my business", "I'm officially a business owner" (all 0/0), and "we closed on our house" 1/0.
- **Finding, noise does harm:** Only the newest 40 posts go to the AI, so a noisy high-volume phrase would push good posts out.
- **Finding, few announcements:** Bluesky gave few first-person birth announcements: the kept new_baby phrases passed about 16 posts in 30 days, and not all are real announcements. new_business will often give zero leads.
- **Trade-off:** Small samples and one 30-day window, so the shares are only a guide. The two largest searches hit the 3-page limit and reached back only about 24 to 25 days.


### AI client: generateText with a structured output, no temperature (29 Nov)
- **Decision:** The judge uses `generateText` with `Output.object` and a Zod schema, a single `callAI` helper that never throws, and one retry after a 429 or a 503. Only the post text and its date are sent to the model, with short ids instead of URIs.
- **Why:** `generateObject` is deprecated in the current AI SDK. The ids stop the model from miscopying long URIs, and the handle and name never leave the app, which matters on a free tier that may use requests for training.
- **Trade-off:** The model ignores a custom temperature, so the same post can get slightly different scores between runs. Step 09 measures how much. A retry also counts toward the 15 requests per minute, and a lead whose request fails twice is saved without a draft and can get one later through Regenerate.

### One score rule for every level (29 Nov)
- **Decision:** The score says how clearly the author is living a recent life event of the four kinds. The level says whether and how to write. Every result with a score under 60 is dropped, whatever its level.
- **Why:** A funeral fundraiser by the person who lost a parent should be kept with no draft, and a friend's fundraiser or an unrelated crisis should be dropped. One rule is easier to explain than a rule with an exception.

### No second lead for a person within 30 days (30 Nov)
- **Decision:** An author with a lead from the last 30 days gets no new one, even if the first was dismissed. Authors are matched by DID, per user.
- **Why:** A handle can change or be invalid, while the DID never changes, so it is the only safe way to recognise the same person. Nobody should be approached twice in a short time.

### Only the keywords are searched (30 Nov)
- **Decision:** The chosen life event is stored as a label. A preset only fills in keywords, and the judge decides each lead's life event.
- **Why:** What is searched is exactly what the user sees.

### Incomplete searches count as done, with a note (30 Nov)
- **Decision:** A search is `failed` if Bluesky returns an error, or if time ran out with nothing fetched. It is also `failed` if the AI cannot judge any batch, the model setting is missing or the database fails. If Bluesky works but no usable posts are left after the filters, it is `done` with 0 leads and no error. If only some AI batches fail, or time ran out after some posts arrived, it is `done` with a note.
- **Why:** Good leads should not be thrown away because one part failed.

### Delete also lifts the 30-day rule (30 Nov)
- **Decision:** After a lead is deleted, the same person can become a lead again.
- **Why:** Delete keeps nothing about the person. Dismiss is the action that remembers.

### Two searches at once can give one author two leads (30 Nov)
- **Decision:** Accepted, not prevented.
- **Consequence:** It needs overlapping searches that find different posts by the same person. The same post cannot be saved twice, and a person reviews every lead.

### Known limitation: "already stored" is checked across all users (30 Nov)
- **Limitation:** A post can only be one lead in the database, so a second user would not see posts that another user already has.
- **Why it is acceptable:** The demo has one user.

### At most 12 drafts per search (30 Nov)
- **Decision:** A search writes drafts for its 12 highest-scoring leads only. The other leads are saved without one and can get it later with "Regenerate".
- **Why:** The free tier allows 15 requests per minute. Running at most 3 calls at once does not enforce that, because it limits calls running together, not calls started per minute. 2 judge requests plus 12 drafts is 14.
- **Trade-off:** Larger searches leave some leads without a draft. Two searches within a minute, or retries, can still hit the limit.

### Draft quality, step 11 (30 Nov)
- **Decision:** I tried two prompt versions on 19 test posts (the second run gave 18 drafts, because one call failed with a 503). The prompt reduces the problems but does not remove them, and the code checks cannot detect them. A person reviews and edits every message, and that review is the safeguard.
- **Still seen after the last change:** a draft that gives the person a feeling they never wrote ("deeply frustrating"), invented cosy details, and one draft (post 32) that repeats the person's worry back to them. Most sensitive drafts start with the same sentence, because each draft is a separate request and the model cannot see the others.
- **Why I stopped:** each extra rule made little difference, and tuning against 19 posts risks fitting the test set.
- **Limits:** the test posts are mostly synthetic, and the wording changes on every run, so I cannot say how much each rule helped.

### A search keeps running when the user leaves the page (30 Nov)
- **Decision:** The search runs inside the server action while the page waits for it. There is no background job, and the user may leave the page.
- **Why:** Tested locally on the production build: the client hung up after 3 seconds, and the search still finished on the server 40 seconds later with its leads saved. Vercel's documentation says the same: a function is only stopped when the client disconnects if `supportsCancellation` is turned on, and this project does not turn it on. If the user moves to another page in the app, the form skips its redirect, so they are not pulled back when the search ends.
- **Trade-off:** Next.js runs a browser tab's server actions one at a time, so Sign out waits until the search ends. The page says so. If the function is killed (by a deploy, or the 300-second limit), the search stays `running` for good. Not tested on Vercel itself.

### Times shown in UTC (30 Nov)
- **Decision:** The recent searches list shows times like "Nov 30, 18:33 UTC", not "Today, 10:42" as in the mockup.
- **Why:** The page is rendered on the server, which does not know the reader's time zone. Showing local time would need client-side code for one column.

### A search stuck on "running" is shown as failed (30 Nov)
- **Decision:** A search still `running` more than 6 minutes (`STALE_SEARCH_MINUTES`) after it started is shown as failed, "Stopped before finishing", on the search page and in the recent searches list. One helper, `displayedStatus`, decides this. The database is not changed.
- **Why:** If the server function is stopped (by a deploy or the 300-second limit), nothing marks the search as failed, and it would show "running" forever. 6 minutes is longer than the function can run.
- **Trade-off:** The database still says `running`, so any future code that reads the status must use the same helper.

### Leads inbox filters live in the URL (30 Nov)
- **Decision:** The four inbox filters (status, life event, level, minimum score) are URL search params. The inbox opens on status New, and default values are left out of the URL, so the default inbox is a plain `/leads`. A missing, unknown or repeated value quietly falls back to its default instead of showing an error. A filter applies as soon as its dropdown changes, with no Apply button.
- **Why:** Filters in the URL survive a refresh and the back button, and a filtered list can be shared as a link. The page reads them on the server, so the only client code is the dropdowns. A hand-edited URL is not worth an error page.
- **Trade-off:** Changing a filter needs JavaScript. Without it, the dropdowns do nothing.

### The inbox shows only the user's own leads, at most 100 (30 Nov)
- **Decision:** The inbox lists the leads of the signed-in user's searches, newest first, capped at `LEADS_SHOWN` (100), with a note when there are more. No paging.
- **Why:** It follows the ownership rule in `CLAUDE.md` and matches the search pages. A small team reviews leads long before there are 100 of them.
- **Trade-off:** Two team members do not see each other's leads. With one demo user this changes nothing, and shared leads would come with roles (see "What I would build next").

### Inbox differences from the mockup (30 Nov)
- **Decision:** The score of a `do_not_contact` lead is shown as a number, not "—". The Life event filter also offers "Other". The selected nav item is near-black, as the UI style in `PLAN.md` said at the time, not grey as in the mockup (step 16 changed it to the soft blue tab, see "Blue visual style from the prototype"). The subtitle says "your searches", not "every search".
- **Why:** The minimum score filter acts on every lead, so a dash next to "Minimum score 80" would hide why a lead is listed. The judge can save leads as `other`, and without the choice they could only be found under "All events".

### The reviewer's message is saved when it is used (30 Nov)
- **Decision:** The review screen has no Save button. "Copy message and open post" and "Mark contacted" both save the text in the box as `finalMessage`, set the status, and record `reviewedBy` and `reviewedAt`. Dismiss records the reviewer but keeps the message. Contacted and dismissed leads are finished: the message is shown read-only, and only Delete remains.
- **Why:** The stored message is then the one that was actually copied or sent. A Save button would be one more step that reviewers can forget.
- **Trade-off:** Edits that are not copied or marked as contacted are lost when the user leaves the page. No action discards them without asking: Regenerate asks first.

### The draft checks only warn on a person's message (30 Nov)
- **Decision:** On the review screen, the same checks as the AI drafts (banned words such as "insurance", links, @mentions, hashtags) show a warning under the message but do not block it. The server only enforces 1 to 300 characters.
- **Why:** A person reviews and sends every message and is responsible for it. A hard block could stop a reasonable message, for example one that answers a question with a link.
- **Trade-off:** A reviewer can still send a message that sells. The warning and the guidelines note are the safeguard.

### Back link without a path in the URL (30 Nov)
- **Decision:** A lead opened from a search page has `?from=search`. A lead opened from the inbox carries the inbox filters. The review page builds the back link from these, reading the filters again with the inbox's own rules.
- **Why:** A `?back=/some/path` param would be simpler, but a crafted link could then send the user to another site (an open redirect).
- **Trade-off:** A lead opened from anywhere else (a bookmark, a shared link) goes back to the inbox.

### Browser confirm dialogs on the review screen (30 Nov)
- **Decision:** Regenerate (when the message was edited or the lead is approved), Dismiss and Delete ask with the browser's own `confirm()` dialog, not a shadcn dialog.
- **Why:** No extra component code, and the dialog can say exactly what will happen, for example that an approved lead goes back to New, or that a deleted person may be found again.
- **Trade-off:** The dialog does not match the app's look.

### Review screen differences from the mockup (30 Nov)
- **Decision:** The "Author is living it" and "Happened recently" ticks are left out. The do_not_contact screen shows only Delete once the lead is dismissed.
- **Why:** The judge returns both answers, but they are not stored: `Lead` has no columns for them, and every saved lead passed the judge anyway. Adding them would need a migration, and older leads would have no values.

### A search keeps its lead count after a delete (30 Nov)
- **Decision:** Deleting a lead does not change `leadCount` on its search.
- **Why:** The funnel records what the search found at the time it ran, like the other counts.
- **Consequence:** After a delete, the funnel can show more leads than the list below it.

### Ten searches per user per hour (30 Nov)
- **Decision:** A user can start at most `MAX_SEARCHES_PER_HOUR = 10` searches in any 60 minutes. Every started search counts, failed ones too, and the check runs before the search row is created. The message says how many minutes are left.
- **Why:** One search makes up to about 14 Gemini requests, and the free tier allows 500 a day. Failed searches also used Bluesky and AI requests. 10 and not 5, because all reviewers sign in with the same demo account and share the limit.
- **Trade-off:** Two searches started at the same moment can both pass the count, so the limit can be passed by one. A database lock would fix this, but it is not worth it for a simple limit.

### Blue visual style from the prototype (30 Nov)
- **Decision:** The neutral near-black style of steps 12 to 15 is replaced by the blue prototype (`docs/design/Prototype.dc.html`, version B). All colours are theme variables in `globals.css`. The life-event and status colours are mapped once, in `lead-badges.tsx`. PLAN.md's UI style section now describes this style.
- **Why:** The near-black style looked unfinished for a product demo. A single blue makes the main action easier to find.
- **Differences from the prototype:** The selected life-event pill keeps dark text, because the prototype's teal and green text is below WCAG AA contrast (about 3.6:1). Cards keep a 1px border together with the shadow, so they don't look faint on a dim screen. The header has a light shadow.

### Prototype parts not built (30 Nov)
- **Decision:** No progress steps while a search runs, only a spinner and "Searching… this can take a few minutes". Recent searches stay a table, not the prototype's card grid. The review screen keeps the step-15 button layout, only restyled.
- **Why:** The server sends nothing until a search ends, so progress steps would be made up. The table shows the time and the filtered count, which the cards leave out. The step-15 actions and their confirm dialogs were already tested, and moving them on the last build day risked breaking them.

### Count of new leads in the header (30 Nov)
- **Decision:** The signed-in layout counts the user's new leads for the badge on "Leads". `runSearch` and `deleteLead` call `revalidatePath("/", "layout")`. The other lead actions already refresh the page. If the count fails, the badge is hidden instead of the page failing.
- **Why:** Layouts do not render again on client-side navigation, so without this the badge would show an old number after a search or a delete. An error in the layout cannot be caught by `(app)/error.tsx`, which sits inside it, so it would replace every page.
- **Consequence:** One small count query more for each page load.

### A one-row header at every width (30 Nov)
- **Decision:** The header is always one row. What does not fit is left out, never wrapped or cut short. The email and avatar show only from 1024px wide, the name "Outreach Agent" from 640px, and the logo tile from 360px. New search, Leads and Sign out are always there.
- **Why:** A two-row header on a phone took too much space and looked unbalanced, and an email cut short with "…" says little. The email is only a reminder of who is signed in, so it can go first.
- **Trade-off:** On a phone or tablet the signed-in email is not visible.

### Demo data, marked without a migration (1 Dec)
- **Decision:** `scripts/seed-demo.ts` adds 3 sample searches (new baby, new home, loss of a parent) with 10 leads for the demo user. They cover every level, every status, and a lead without a draft. Sample leads have `platform = "sample"`, and sample searches have fixed ids starting with `sample-`. The app shows a "Sample" badge on them and a banner on the search page. `--remove` deletes only rows with these markers.
- **Why:** The app needs content even if a free-tier limit is reached during review, and made-up posts must never look real. Existing columns carry the marker, so no migration runs on the production database. `platform` already says where a post came from, and a real search id is a UUID, so neither marker can match real data.
- **Trade-off:** The search marker is a naming rule, not a column, so the app has to check `isSampleSearch(id)`. A migration adding `Search.isSample` would be more explicit.

### Sample posts written from scratch, with reserved handles (1 Dec)
- **Decision:** Every sample post and name was written for the demo, not copied or reworded from Bluesky. Handles end in `.example`, a reserved domain (RFC 2606) that no Bluesky account can have. Author ids are `sample:userN`, which is not a DID.
- **Why:** The repository is public, and the demo must not show real people or posts that look real.
- **Trade-off:** The posts were written with AI help, so they are tidier than real posts. The funnel numbers are made up too, which the banner says.

### Sample leads have no post to open (1 Dec)
- **Decision:** Sample leads store an empty `postUrl`. For them the handle is plain text, "Open original post" becomes a note, and the main button is "Copy message": it copies the message and approves the lead, but opens no tab.
- **Why:** A placeholder URL would open a broken or wrong page during the demo. If a link is ever missed, an empty href stays on the same page.

### Running the seed again resets the sample data (1 Dec)
- **Decision:** Each run deletes the sample data and writes it again in one transaction. Post and search dates are counted back from the run, and the searches are at least a day old.
- **Why:** This makes the seed safe to run more than once, and it puts statuses changed while testing back to the start. Relative dates keep the posts looking recent. Old searches do not use up the hourly search limit.
- **Consequence:** Run the seed shortly before recording the video. Changes made to sample leads are lost on the next run.

### Final audit: safe fix applied, 8 high warnings left open (1 Dec)
- **Decision:** I ran the plain `npm audit fix` (no `--force`). It raised `cross-spawn` from 7.0.6 to 7.1.2 (the one critical warning, a Windows-only issue in dev tools) and three Bluesky library parts by a patch version (`@atproto/common-web`, `@atproto/lexicon`, `@atproto/xrpc`). Only the lockfile changed. The 8 high warnings left need forced downgrades: `effect` inside the Prisma CLI (the fix installs Prisma 6.12, see "Stay on Prisma 7.10.1") and an old `zod` copy inside `@atproto/api` (the fix installs `@atproto/api` 0.13.6).
- **Why:** A forced downgrade of the ORM or the Bluesky client a day before the deadline risks more than the warnings. The `zod` copy only checks Bluesky's own responses, and the `effect` issue is in the CLI, which does not run in the app.
- **Consequence:** Tests, lint, type check, build and a live read-only Bluesky search passed after the fix. The remaining warnings go away when Prisma and `@atproto/api` ship updated dependencies.

### Company contacts kept out of the repository (1 Dec)
- **Decision:** `PLAN.md` no longer names the people the submission goes to. Their addresses remain in earlier commits, because rewriting history would break the "full history" the task asks for.
- **Why:** They are other people's contact details, and the repository is public. The secret scan of all commits found no keys, passwords or connection strings.

<!-- New entries go here, same format: Decision, Why, and Trade-off or Consequence if any. -->

## Judge quality (step 09)

- Labelled posts: 40 (25 leads, 15 not), labelled by hand before seeing any AI answer. 16 are reworded from real posts and 24 are synthetic, including all loss, do_not_contact and new_business posts.
- First prompt, two runs: 38 of 40 matched on lead and level both times. Lead or not: 38 and 39 of 40. Level: 24 of 25. Life event: 25 of 25. Unsafe misses: 0. One post changed between runs.
- Main mistakes: two posts about events more than a month old, which I counted as leads and the judge's 30-day rule did not.
- No prompt change, so there is no "after" number: the mismatches were about the definition of "recent", and changing it for two posts risked letting old events in.
- Limits: a small set, mostly synthetic and written by an AI, so probably easier than real posts. "0 unsafe" rests on 5 do_not_contact posts (all synthetic) and 6 sensitive leads.
- Afterwards I corrected two labels that contradicted my written rules: post 16 to `sensitive` (grief), and post 21 to not a lead (closed in the summer, older than 30 days). Re-run with the same prompt (24 leads): 40 and 39 of 40 overall, 0 unsafe misses. The one miss was post 16, whose score moves around the cut-off between runs. These labels were changed after I saw the AI's answers, so the first numbers are the independent ones.


## Where AI helped

- While setting up the database, Claude Code found two problems before they could cost me time: the direct Supabase host only has an IPv6 address, which my machine could not reach, so I switched migrations to the session pooler, and the latest version of Prisma on npm was a release candidate, so I pinned the exact stable version instead.
- While building the login, Claude Code noticed that this version of Next.js calls the session file `proxy.ts` and not `middleware.ts`, and it pointed out that layouts do not run again on client-side navigation. Because of that, every protected page checks the user itself.
- Before writing the rule for GIF posts, Claude Code searched real posts to see how Bluesky stores them. GIFs look exactly like link cards, so the filter in step 06 would have removed every "we just had a baby" post with a GIF. It then limited the exception to the one host it had seen in the live data.
- Claude Code compared quoted and unquoted search phrases with numbers from real searches instead of guessing: for "we just had a baby", 6 of 6 results contained the phrase when quoted, against 6 of 144 unquoted. The same test showed that quoted phrases give very few posts, so each life event needs several phrases.
- When Claude Code planned the test fixtures, it questioned the plan it was given and raised the privacy problem of publishing real people's posts, which led me to reword them.
- To check that the filter-order tests really protect the order, Claude Code temporarily moved "newest per author" ahead of the link filter and confirmed that both order tests failed, then restored the file. It also noticed that a repeat search could create a second lead for the same person, which led to the 30-day rule in step 10.
- Claude Code ran live tests for every planned search phrase and reported counts and a rough relevance share, without saving any post texts, so the final list rests on evidence and not on guesses.
- The judge disagreed with my hand labels on two posts, and when I checked them against my own written rules, the judge was right both times: I had marked a home bought "in the summer" as a recent lead, and a post about a father's death as `normal` instead of `sensitive`. I corrected the labels in a separate commit and kept both sets of numbers.
- Claude Code found that the rule in our own plan, "3 calls at once stays under 15 requests per minute", was wrong, because it limits calls running together and not calls started per minute. The fix is a cap of 12 drafts per search.
- While building the search result page, Claude Code noticed that Lead has no userId, so ownership is checked only through the search. It also found one write in regenerate that skipped this filter. That write was safe because of the check just before it, but I added the filter and a test, and made it a rule in CLAUDE.md.
- The review screen needed the same banned-word check as the AI drafts, but that check lived in the file that loads the AI SDK, and importing it into a browser component would have bundled the SDK. Claude Code moved the check into its own small file. Its plan also built the back link from known values (from=search or the inbox filters) instead of a ?back= path, which would have let a crafted link send users to another site.
- Before adding the count of new leads to the header, Claude Code checked the Next 16 docs. They showed that (app)/error.tsx cannot catch errors from the layout above it, so a database hiccup in the count would have broken every signed-in page. The count now fails quietly and only hides the badge.


## Where AI got things wrong

- The plan assumed that the Prisma command line tool could verify the database's SSL certificate the same way the app does. When I tested it, the tool rejected even the correct Supabase certificate on my Mac, so the assumption was wrong. The app still verifies the certificate, but migrations and Prisma Studio connect encrypted without verifying the server. I wrote this down as a known weakness and I run them only from a network I trust. The better fix would be to run migrations from a Linux CI job, which I would build with more time.
- The first version of `CLAUDE.md` told me to use Supabase's direct connection for migrations. That host only has an IPv6 address on the free plan, so my machine could not reach it, and Claude Code caught it before the first migration ran. I now use the session pooler for migrations, and `CLAUDE.md` says so.
- `PLAN.md`, which I drafted together with Claude in the chat, asked for both a server and a browser Supabase client for step 03. When Claude Code made its plan for the step, it showed that nothing would use the browser client, because login and logout run as server actions. I dropped it and updated `PLAN.md` and `CLAUDE.md` so the docs match the code.
- The plan for the Bluesky adapter said that plain `node` could run my test script. It missed that the Bluesky library breaks under Node's default module format, and I only found out by running the script. The fix was to add `tsx` for running scripts and set `"type": "module"` in `package.json`, and I checked the deployed app afterwards.
- The first version of the Bluesky login code could log in twice when two searches started at the same moment. Claude Code found this when it read its own code again, before any search ran in production, and fixed it by sharing one pending login between the two calls.
- `PLAN.md` said to save about 40 real Bluesky posts as test fixtures with anonymised handles. Claude Code pointed out that changing the handle does not anonymise a post, because the exact text finds the author, and some of these people had just lost a parent. The repository is public, so the test fixtures were reworded in step 09 and contain no real names, handles or links. Before that, the tests used only posts I made up.
- `PLAN.md` listed "newest post per author" before the link and hashtag filters. Claude Code pointed out that this would remove an author's good older post whenever their newest post had a link, so I changed the order and added tests for it.
- The phrase list in `PLAN.md` was drafted from only three manual searches. When Claude Code tested every phrase against live data (30 days, counts only), 5 of the 16 planned phrases had to be dropped. "we're expecting" matched weather and sports and would have pushed real posts out of the 40 sent to the AI, and others returned almost nothing. I added tested replacements and recorded the counts.
- The first judge prompt defined the score as "how suitable the post is for a warm first message". The first test run showed the flaw: a fundraising post by someone living the event scored 5, so the rule "drop under 60" would have removed a funeral fundraiser I wanted to keep. The score now measures only the life event, and the level decides whether to write.
- `CLAUDE.md`, which I drafted with AI, told Claude Code to use `generateObject`. Claude Code checked the installed SDK and found it deprecated, so the project uses `generateText` with a structured output instead.
- Claude Code's first plan for the test posts fetched real posts about the death of a parent and reworded them. I changed it so that the grief and do-not-contact posts are written from scratch, which means no real post about someone's loss was fetched, read or stored. The cost is that those 12 posts are synthetic, and I say so in the write-up.
- The draft model gave people feelings they never wrote ("deeply frustrating"), added cosy details and, in one case, repeated a person's worry back to them. Two prompt versions reduced this but did not remove it, so the write-up says that a person's review is the safeguard.
- Claude Code's plan for the search result page told the user to reload a `running` search in a minute. It missed its own step 12 note that a search whose function is stopped stays `running` forever. I added a rule: a search still running after 6 minutes is shown as failed. The rule only changes what is displayed.
- In step 16 Claude Code reported that the tables "keep their horizontal scroll" on phones without measuring it. When asked to find the overflow, it measured every page at 375px in headless Chrome. The cause was a screen-reader-only table header that escaped its scroll box because the box wasn't positioned, a bug present since step 12. It fixed the box rather than hiding the overflow on the page.


## What I would build next with another month

- More sources once proper API access exists (Reddit, X, Threads, YouTube).
- Scheduled searches that collect new leads every few hours.
- Learning from reviewers: track why leads were dismissed and use it to improve the judge.
- Automatic deletion of old leads, an audit log, and roles for team members.
- A paid AI tier with no training on the data.
