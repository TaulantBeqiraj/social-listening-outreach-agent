"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { LEAD_STATUS_LABELS } from "@/components/leads-table";
import { LEVEL_LABELS } from "@/components/level-badge";
import {
  type LeadFilters as Filters,
  leadFiltersToQuery,
  SCORE_OPTIONS,
} from "@/lib/lead-filters";
import { LIFE_EVENT_LABELS } from "@/lib/pipeline/presets";
import { cn } from "@/lib/utils";

type Option = { value: string; label: string };

function toOptions(labels: Record<string, string>): Option[] {
  return Object.entries(labels).map(([value, label]) => ({ value, label }));
}

// "All" comes last for status, because the inbox opens on New, and first for the
// others, because there it is the default.
const STATUS_OPTIONS = [
  ...toOptions(LEAD_STATUS_LABELS),
  { value: "all", label: "All" },
];
const EVENT_OPTIONS = [
  { value: "all", label: "All events" },
  ...toOptions(LIFE_EVENT_LABELS),
];
const LEVEL_OPTIONS = [
  { value: "all", label: "All levels" },
  ...toOptions(LEVEL_LABELS),
];
const MIN_SCORE_OPTIONS = SCORE_OPTIONS.map((score) => ({
  value: String(score),
  label: String(score),
}));

// The filters live in the URL, so they survive a refresh and can be shared as a
// link. The page reads them on the server; this component only changes the URL.
export function LeadFilters({ current }: { current: Filters }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function change(key: keyof Filters, value: string) {
    const next = {
      ...current,
      [key]: key === "minScore" ? Number(value) : value,
    } as Filters;
    const query = leadFiltersToQuery(next);
    // replace, not push: the back button should leave the inbox, not step back
    // through every filter change.
    startTransition(() => {
      router.replace(query ? `/leads?${query}` : "/leads", { scroll: false });
    });
  }

  return (
    <div
      className={cn(
        "flex flex-wrap items-end gap-4 transition-opacity",
        isPending && "opacity-60",
      )}
    >
      <FilterSelect
        id="filter-status"
        label="Status"
        value={current.status}
        options={STATUS_OPTIONS}
        onChange={(value) => change("status", value)}
      />
      <FilterSelect
        id="filter-event"
        label="Life event"
        value={current.event}
        options={EVENT_OPTIONS}
        onChange={(value) => change("event", value)}
      />
      <FilterSelect
        id="filter-level"
        label="Level"
        value={current.level}
        options={LEVEL_OPTIONS}
        onChange={(value) => change("level", value)}
      />
      <FilterSelect
        id="filter-score"
        label="Minimum score"
        value={String(current.minScore)}
        options={MIN_SCORE_OPTIONS}
        onChange={(value) => change("minScore", value)}
      />
      <Link
        href="/leads"
        scroll={false}
        className="text-subtle-foreground hover:text-foreground flex h-9 items-center px-3 underline-offset-4 hover:underline"
      >
        Clear filters
      </Link>
    </div>
  );
}

function FilterSelect({
  id,
  label,
  value,
  options,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  options: Option[];
  onChange: (value: string) => void;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-subtle-foreground text-[13px]">
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="bg-card focus-visible:border-ring h-9 min-w-35 rounded-lg border px-2.5 outline-none"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}
