type FunnelCounts = {
  fetchedCount: number;
  unreadableCount: number;
  filteredCount: number;
  sentToAiCount: number;
  judgedCount: number;
  leadCount: number;
};

// Shows how many posts were left after each step of the pipeline.
export function SearchFunnel({ counts }: { counts: FunnelCounts }) {
  const steps = [
    { label: "Fetched", value: counts.fetchedCount },
    { label: "Passed the filters", value: counts.filteredCount },
    { label: "Sent to the AI", value: counts.sentToAiCount },
    { label: "Leads", value: counts.leadCount },
  ];

  // Without these, the steps can look wrong: "sent to the AI" is capped at 40 posts,
  // and "judged" is lower than "sent" when an AI batch failed and was skipped.
  const notes = [];
  if (counts.unreadableCount > 0) {
    notes.push(`${counts.unreadableCount} fetched posts could not be read`);
  }
  if (counts.filteredCount > counts.sentToAiCount) {
    notes.push(`only the newest ${counts.sentToAiCount} posts went to the AI`);
  }
  if (counts.judgedCount < counts.sentToAiCount) {
    notes.push(`${counts.judgedCount} of them were judged`);
  }

  return (
    <section className="flex flex-col gap-2">
      <ol className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {steps.map((step) => (
          <li
            key={step.label}
            className="bg-card flex flex-col gap-1 rounded-xl border px-4 py-3"
          >
            <span className="text-subtle-foreground text-[13px]">
              {step.label}
            </span>
            <span className="text-2xl font-semibold tabular-nums">
              {step.value}
            </span>
          </li>
        ))}
      </ol>
      {notes.length > 0 && (
        <p className="text-muted-foreground text-[13px]">{notes.join(" · ")}</p>
      )}
    </section>
  );
}
