"use client";

import { LoaderCircle, Search, X } from "lucide-react";
import { useRouter } from "next/navigation";
import {
  type FormEvent,
  type KeyboardEvent,
  useEffect,
  useRef,
  useState,
  useTransition,
} from "react";
import { runSearch } from "@/actions/search";
import { EventDot, LIFE_EVENT_PILL_COLORS } from "@/components/lead-badges";
import { SelectBox } from "@/components/select-box";
import { Button } from "@/components/ui/button";
import {
  MAX_KEYWORD_LENGTH,
  MAX_KEYWORDS,
  MAX_PAGES,
  PAGE_SIZE,
} from "@/lib/limits";
import { LIFE_EVENT_LABELS, PRESETS } from "@/lib/pipeline/presets";
import { cn } from "@/lib/utils";

type Preset = keyof typeof PRESETS;

const PRESET_KEYS = Object.keys(PRESETS) as Preset[];

// The judge treats events older than 30 days as not recent (MAX_SINCE_DAYS).
const TIME_WINDOWS = [7, 14, 30];

// Pills lift a little on hover, as in the prototype. The selected one is tinted in
// the event's colour; its text stays dark, because some event colours are too
// light to read as text.
const pillClass =
  "inline-flex h-10 items-center gap-2 rounded-full border px-4 font-medium transition-[translate,box-shadow,background-color] duration-200 hover:shadow-raised motion-safe:hover:-translate-y-px disabled:pointer-events-none disabled:opacity-50";
const unselectedPillClass = "bg-card";

export function SearchForm() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  // null means "Custom": the person types their own phrases.
  const [preset, setPreset] = useState<Preset | null>("new_baby");
  const [phrases, setPhrases] = useState<string[]>(PRESETS.new_baby);
  const [draft, setDraft] = useState("");
  const [sinceDays, setSinceDays] = useState(14);
  const [error, setError] = useState("");

  // A search keeps running on the server when the person moves to another page.
  // When it ends, they must not be pulled back to it, so the redirect is skipped.
  const isOnPage = useRef(false);
  useEffect(() => {
    isOnPage.current = true;
    return () => {
      isOnPage.current = false;
    };
  }, []);

  const isFull = phrases.length >= MAX_KEYWORDS;

  function choosePreset(next: Preset | null) {
    setPreset(next);
    setPhrases(next ? PRESETS[next] : []);
    setError("");
  }

  function addPhrase(text: string) {
    const phrase = text.trim();
    if (phrase && !phrases.includes(phrase) && !isFull) {
      setPhrases([...phrases, phrase]);
    }
    setDraft("");
  }

  function removePhrase(phrase: string) {
    setPhrases(phrases.filter((p) => p !== phrase));
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    // Enter adds the phrase instead of submitting the form. Commas are not
    // separators, because a phrase may contain one.
    if (event.key === "Enter") {
      event.preventDefault();
      addPhrase(draft);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // A phrase still in the input counts too, so it is not lost silently.
    const typed = draft.trim();
    const keywords =
      typed && !phrases.includes(typed) ? [...phrases, typed] : phrases;
    setError("");

    startTransition(async () => {
      try {
        // The action validates everything again: this form is not trusted.
        const outcome = await runSearch({
          keywords,
          lifeEvent: preset ?? undefined,
          sinceDays,
        });
        if (!isOnPage.current) return;
        if (outcome.searchId) {
          // Also for a failed search: its page shows the reason.
          router.push(`/searches/${outcome.searchId}`);
        } else {
          setError(outcome.error ?? "The search could not be started.");
        }
      } catch {
        setError(
          "The search could not be started. Check your connection and try again.",
        );
      }
    });
  }

  const hasKeywords = phrases.length > 0 || draft.trim().length > 0;

  return (
    <form
      onSubmit={handleSubmit}
      className="surface flex flex-col gap-6 p-5 sm:p-7"
    >
      <div className="flex flex-col gap-2.5">
        <span id="life-event" className="font-medium">
          Life event
        </span>
        <div
          role="group"
          aria-labelledby="life-event"
          className="flex flex-wrap gap-2"
        >
          {PRESET_KEYS.map((key) => (
            <button
              key={key}
              type="button"
              aria-pressed={preset === key}
              disabled={isPending}
              onClick={() => choosePreset(key)}
              className={cn(
                pillClass,
                preset === key
                  ? cn("ring-3", LIFE_EVENT_PILL_COLORS[key])
                  : unselectedPillClass,
              )}
            >
              <EventDot event={key} />
              {LIFE_EVENT_LABELS[key]}
            </button>
          ))}
          <button
            type="button"
            aria-pressed={preset === null}
            disabled={isPending}
            onClick={() => choosePreset(null)}
            className={cn(
              pillClass,
              preset === null
                ? cn("ring-3", LIFE_EVENT_PILL_COLORS.other)
                : unselectedPillClass,
            )}
          >
            <EventDot event="other" />
            Custom
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-2.5">
        <label htmlFor="phrase-input" className="font-medium">
          Phrases and hashtags
        </label>
        <div className="bg-field focus-within:border-ring flex flex-wrap items-center gap-2 rounded-[10px] border p-2.5">
          {phrases.map((phrase) => (
            <span
              key={phrase}
              className="bg-primary-soft text-primary-soft-foreground inline-flex items-center gap-1.5 rounded-lg py-1 pr-1.5 pl-2.5 font-medium"
            >
              {phrase}
              <button
                type="button"
                aria-label={`Remove ${phrase}`}
                disabled={isPending}
                onClick={() => removePhrase(phrase)}
                className="text-primary hover:text-primary-soft-foreground p-0.5"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            </span>
          ))}
          <input
            id="phrase-input"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={handleKeyDown}
            maxLength={MAX_KEYWORD_LENGTH}
            disabled={isPending || isFull}
            placeholder={
              isFull
                ? `Up to ${MAX_KEYWORDS} phrases`
                : "Add a phrase or #hashtag, then press Enter"
            }
            className="placeholder:text-muted-foreground min-w-0 flex-[1_1_180px] bg-transparent p-1 outline-none"
          />
        </div>
        <span className="text-muted-foreground text-[13px]">
          First-person phrases find people living the event, not news or ads
          about it. Up to {MAX_KEYWORDS} phrases.
        </span>
      </div>

      <div className="flex flex-wrap items-end gap-4">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="time-window" className="font-medium">
            Time window
          </label>
          <SelectBox
            id="time-window"
            value={sinceDays}
            disabled={isPending}
            onChange={(event) => setSinceDays(Number(event.target.value))}
            className="h-10.5 min-w-45"
          >
            {TIME_WINDOWS.map((days) => (
              <option key={days} value={days}>
                Last {days} days
              </option>
            ))}
          </SelectBox>
        </div>
        <div className="grow" />
        <span className="text-muted-foreground text-[13px]">
          Bluesky · English · up to {MAX_PAGES * PAGE_SIZE} posts per phrase
        </span>
        <Button
          type="submit"
          disabled={isPending || !hasKeywords}
          className="h-11.5 gap-2 rounded-[10px] px-5.5"
        >
          {isPending ? (
            <LoaderCircle className="animate-spin" aria-hidden="true" />
          ) : (
            <Search aria-hidden="true" />
          )}
          {isPending ? "Searching…" : "Run search"}
        </Button>
      </div>

      {isPending && (
        // No progress steps: the server sends nothing until the search ends, so
        // any steps shown here would be made up.
        <p
          role="status"
          className="bg-primary-soft text-primary-soft-foreground motion-safe:animate-page-in rounded-[10px] px-4 py-3"
        >
          <span className="font-medium">
            Searching… this can take a few minutes.
          </span>{" "}
          You can leave this page: the search keeps running and appears under
          Recent searches when it is done. Sign out waits until it ends.
        </p>
      )}
      {error && (
        <p role="alert" className="text-destructive">
          {error}
        </p>
      )}
    </form>
  );
}
