// The checks every draft must pass. Kept apart from draft.ts, which loads the AI
// SDK, so the review screen can run them in the browser on the person's edits.
import { BANNED_DRAFT_WORDS, MAX_DRAFT_LENGTH } from "@/lib/limits";

const bannedWords = new RegExp(
  `\\b(${BANNED_DRAFT_WORDS.join("|")})s?\\b`,
  "i",
);

// The prompt asks for all of this already. The code does not rely on it.
export function findDraftProblem(message: string) {
  if (message.length > MAX_DRAFT_LENGTH) return "too long";
  if (/https?:|www\.|\b[a-z0-9-]+\.(com|net|org|io|co)\b/i.test(message)) {
    return "link";
  }
  if (message.includes("@")) return "mention";
  if (/#[\p{L}\p{N}_]/u.test(message)) return "hashtag";
  if (bannedWords.test(message)) return "banned word";
  return null;
}
