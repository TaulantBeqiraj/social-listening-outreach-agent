// The sample searches and leads for the demo. Every post, name and handle here
// was written for the demo: nothing is copied or reworded from real Bluesky posts.
// Pure data, no database, so tests/demo-data.test.ts can check it.
import type { LeadStatus, Level, LifeEvent } from "@/generated/prisma/enums";
import type {
  LeadCreateWithoutSearchInput,
  SearchCreateInput,
} from "@/generated/prisma/models";
import { PRESETS } from "@/lib/pipeline/presets";
import { SAMPLE_SEARCH_ID_PREFIX } from "@/lib/sample-data";
import { PLATFORM } from "@/lib/sources/types";

const HOUR_MS = 60 * 60_000;

type DemoLead = {
  // Short and unique: becomes the post uri and the author id.
  key: string;
  authorName: string;
  text: string;
  // Hours before the seed runs, so the posts always look recent.
  postedHoursAgo: number;
  score: number;
  level: Level;
  reason: string;
  suggestedMessage: string | null;
  finalMessage: string | null;
  status: LeadStatus;
};

type DemoSearch = {
  // Becomes "sample-<key>", the marker the app checks.
  key: string;
  lifeEvent: Exclude<LifeEvent, "other">;
  sinceDays: number;
  createdHoursAgo: number;
  // Made up, but consistent: fetched >= filtered >= sent to AI, at most 40 sent.
  funnel: {
    fetchedCount: number;
    unreadableCount: number;
    filteredCount: number;
    sentToAiCount: number;
  };
  leads: DemoLead[];
};

const DEMO_SEARCHES: DemoSearch[] = [
  {
    key: "new-baby",
    lifeEvent: "new_baby",
    sinceDays: 7,
    createdHoursAgo: 26,
    funnel: {
      fetchedCount: 212,
      unreadableCount: 3,
      filteredCount: 31,
      sentToAiCount: 31,
    },
    leads: [
      {
        key: "user1",
        authorName: "Maya",
        text: "We just had a baby! Our daughter arrived Tuesday night after a very long day, and I'm still in awe of how tiny her hands are. Running on no sleep and pure happiness.",
        postedHoursAgo: 30,
        score: 94,
        level: "normal",
        reason:
          "First-person news about the birth of their daughter this week, shared openly and happily.",
        suggestedMessage:
          "Congratulations on your daughter! Those first days of tiny hands and no sleep are unforgettable. Wishing you both a gentle, happy start together.",
        finalMessage: null,
        status: "new",
      },
      {
        key: "user2",
        authorName: "Dev",
        text: "My wife gave birth to our son on Sunday. Both of them are doing great and I have already taken about four hundred photos. First week as a dad and I'm loving it.",
        postedHoursAgo: 50,
        score: 88,
        level: "normal",
        reason:
          "The author's son was born a few days ago; a proud, first-person post from a new father.",
        suggestedMessage:
          "Congratulations on your son! Four hundred photos in the first week sounds exactly right. Enjoy every bit of it.",
        // Edited by the reviewer before copying it.
        finalMessage:
          "Congratulations on your son, and welcome to fatherhood! Four hundred photos in week one sounds exactly right. Enjoy every bit of it.",
        status: "approved",
      },
      {
        key: "user3",
        authorName: "Sam",
        text: "I just had a baby and nobody warned me how much I would cry at diaper commercials now. Baby girl is 9 days old and already runs the house.",
        postedHoursAgo: 70,
        score: 81,
        level: "normal",
        reason:
          "The author had a baby girl 9 days ago and writes about it in a light, open way.",
        suggestedMessage:
          "Congratulations on your little girl! Nine days in and already in charge sounds about right. Wishing you lots of rest and happy moments.",
        finalMessage:
          "Congratulations on your little girl! Nine days in and already in charge sounds about right. Wishing you lots of rest and happy moments.",
        status: "contacted",
      },
      {
        // No draft: in a real search only the highest scores get one during the
        // search (MAX_DRAFTS_PER_SEARCH); the others get one through Regenerate.
        key: "user4",
        authorName: "Lena",
        text: "We just had a baby, our second! Big brother is taking his new job very seriously and keeps bringing her his toy trucks.",
        postedHoursAgo: 100,
        score: 68,
        level: "normal",
        reason: "The author announces the recent birth of their second child.",
        suggestedMessage: null,
        finalMessage: null,
        status: "new",
      },
    ],
  },
  {
    key: "new-home",
    lifeEvent: "new_home",
    sinceDays: 14,
    createdHoursAgo: 50,
    funnel: {
      fetchedCount: 268,
      unreadableCount: 0,
      filteredCount: 46,
      sentToAiCount: 40,
    },
    leads: [
      {
        key: "user5",
        authorName: "Chris",
        text: "We just bought a house! Got the keys this morning, ate pizza on the floor of an empty living room, and it was perfect.",
        postedHoursAgo: 60,
        score: 90,
        level: "normal",
        reason:
          "The author and their partner bought a house and got the keys today.",
        suggestedMessage:
          "Congratulations on the new house! Pizza on the floor of an empty living room is the best first dinner there is. Hope the move goes smoothly.",
        finalMessage: null,
        status: "new",
      },
      {
        key: "user6",
        authorName: "Priya",
        text: "Closed on our house today after six months of looking. First thing on the list: painting the kitchen something other than beige.",
        postedHoursAgo: 90,
        score: 84,
        level: "normal",
        reason:
          "The author closed on their first house today after a long search.",
        suggestedMessage:
          "Congratulations on closing, six months of looking finally paid off! Good luck with the kitchen, I hope you find the perfect color.",
        finalMessage: null,
        status: "new",
      },
      {
        key: "user7",
        authorName: "Jordan",
        text: "Moved into our new home this weekend. Every box is labeled 'misc' and I regret everything, but the backyard is great.",
        postedHoursAgo: 130,
        score: 72,
        level: "normal",
        reason:
          "The author moved into a new home this weekend and jokes about unpacking.",
        suggestedMessage:
          "Congratulations on the new home! The boxes labeled 'misc' get everyone. Enjoy that backyard once the unpacking is done.",
        finalMessage: null,
        status: "dismissed",
      },
    ],
  },
  {
    key: "loss-of-parent",
    lifeEvent: "loss_of_parent",
    sinceDays: 7,
    createdHoursAgo: 74,
    funnel: {
      fetchedCount: 154,
      unreadableCount: 1,
      filteredCount: 22,
      sentToAiCount: 22,
    },
    leads: [
      {
        key: "user8",
        authorName: "Alex",
        text: "My dad passed away on Friday. He taught me to fish, to fix a bike, and to always say thank you to the bus driver. I'm going to miss him every day.",
        postedHoursAgo: 80,
        score: 86,
        level: "sensitive",
        reason:
          "The author's father died a few days ago. A recent loss written in grief, so sensitive.",
        suggestedMessage:
          "I'm so sorry about your dad. He sounds like a wonderful man. Thinking of you.",
        finalMessage: null,
        status: "new",
      },
      {
        key: "user9",
        authorName: "Taylor",
        text: "Lost my mother last week. The house is so quiet now. Thank you to everyone who has sent kind words.",
        postedHoursAgo: 110,
        score: 79,
        level: "sensitive",
        reason:
          "The author lost their mother last week and is grieving, so sensitive.",
        suggestedMessage:
          "I'm very sorry for the loss of your mother. Sending you warm thoughts.",
        finalMessage: null,
        status: "dismissed",
      },
      {
        // do_not_contact: never a draft, the reason is shown instead.
        key: "user10",
        authorName: "Robin",
        text: "My mom passed away suddenly and we can't cover the funeral costs. If you can share or give anything, it would mean the world to our family.",
        postedHoursAgo: 95,
        score: 83,
        level: "do_not_contact",
        reason:
          "A recent loss of the author's mother, with a request for help paying for the funeral. Fundraising and financial hardship: do not contact.",
        suggestedMessage: null,
        finalMessage: null,
        status: "new",
      },
    ],
  },
];

function hoursBefore(now: Date, hours: number) {
  return new Date(now.getTime() - hours * HOUR_MS);
}

function toLead(
  lead: DemoLead,
  lifeEvent: LifeEvent,
  userId: string,
  searchCreatedAt: Date,
  now: Date,
): LeadCreateWithoutSearchInput {
  // A reviewed lead records who reviewed it, as the review actions do.
  const isReviewed = lead.status !== "new";
  return {
    platform: PLATFORM.sample,
    postUri: `sample:${lead.key}`,
    // No real post exists. The app never links a sample lead (see isSampleLead);
    // if a link is ever missed, an empty href stays on the same page.
    postUrl: "",
    // Not a DID, so it can never match a real author in the 30-day rule.
    authorId: `sample:${lead.key}`,
    // ".example" is reserved (RFC 2606): no real Bluesky account can have it.
    authorHandle: `${lead.authorName.toLowerCase()}.example`,
    authorName: lead.authorName,
    text: lead.text,
    postedAt: hoursBefore(now, lead.postedHoursAgo),
    lifeEvent,
    score: lead.score,
    level: lead.level,
    reason: lead.reason,
    suggestedMessage: lead.suggestedMessage,
    finalMessage: lead.finalMessage,
    status: lead.status,
    reviewedBy: isReviewed ? userId : null,
    reviewedAt: isReviewed ? hoursBefore(now, 2) : null,
    createdAt: searchCreatedAt,
  };
}

// The searches with their leads, ready for prisma.search.create. Dates are counted
// back from `now`; the searches are at least a day old, so they do not count
// toward the hourly search limit.
export function buildDemoSearches(userId: string, now: Date) {
  return DEMO_SEARCHES.map((search) => {
    const createdAt = hoursBefore(now, search.createdHoursAgo);
    const leads = search.leads.map((lead) =>
      toLead(lead, search.lifeEvent, userId, createdAt, now),
    );
    return {
      id: `${SAMPLE_SEARCH_ID_PREFIX}${search.key}`,
      userId,
      keywords: PRESETS[search.lifeEvent],
      lifeEvent: search.lifeEvent,
      sinceDays: search.sinceDays,
      status: "done",
      ...search.funnel,
      // Every post sent was judged: no failed batches in the sample.
      judgedCount: search.funnel.sentToAiCount,
      leadCount: leads.length,
      createdAt,
      leads: { create: leads },
    } satisfies SearchCreateInput;
  });
}
