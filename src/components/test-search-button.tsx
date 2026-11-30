"use client";

// TEMPORARY (step 10): runs one preset search. Removed in step 12.
import { useState, useTransition } from "react";
import { runSearch } from "@/actions/search";
import { Button } from "@/components/ui/button";
import { PRESETS } from "@/lib/pipeline/presets";

export function TestSearchButton() {
  const [result, setResult] = useState("");
  const [isPending, startTransition] = useTransition();

  function handleClick() {
    startTransition(async () => {
      const started = Date.now();
      const outcome = await runSearch({
        keywords: PRESETS.new_home,
        lifeEvent: "new_home",
        sinceDays: 30,
      });
      const seconds = Math.round((Date.now() - started) / 1000);
      setResult(
        `${outcome.status} in ${seconds} s. ${outcome.error ?? ""} Search id: ${outcome.searchId}`,
      );
    });
  }

  return (
    <div className="flex flex-col items-center gap-2">
      <Button onClick={handleClick} disabled={isPending}>
        {isPending ? "Searching..." : "Test search (new home)"}
      </Button>
      <p role="status" className="text-sm">
        {result}
      </p>
    </div>
  );
}
