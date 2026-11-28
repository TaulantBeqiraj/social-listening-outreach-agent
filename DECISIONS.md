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

<!-- New entries go here, same format: Decision, Why, and Trade-off or Consequence if any. -->

## Judge quality (step 09)

- Labelled posts: _
- First prompt: _ of _ matched my labels. Main mistakes: _
- After one prompt change: _ of _ matched. What I changed: _

## Where AI helped

<!-- Example: "Generated the Prisma schema and the shadcn review screen in minutes; I only changed field names." -->

-

## Where AI got things wrong

<!-- Write these down the moment they happen: what it did, how I noticed, how I fixed it. -->
<!-- Example: "Used an outdated searchPosts parameter; the request failed; checked the Bluesky docs and fixed it." -->

-

## What I would build next with another month

- More sources once proper API access exists (Reddit, X, Threads, YouTube).
- Scheduled searches that collect new leads every few hours.
- Learning from reviewers: track why leads were dismissed and use it to improve the judge.
- Automatic deletion of old leads, an audit log, and roles for team members.
- A paid AI tier with no training on the data.
