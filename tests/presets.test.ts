import { describe, expect, it } from "vitest";
import { PRESETS } from "@/lib/pipeline/presets";

describe("PRESETS", () => {
  it("returns the phrases of a life event", () => {
    expect(PRESETS.new_baby).toEqual([
      "we just had a baby",
      "I just had a baby",
      "my wife gave birth",
    ]);
  });

  it("has at least one phrase for every life event", () => {
    for (const phrases of Object.values(PRESETS)) {
      expect(phrases.length).toBeGreaterThan(0);
    }
  });

  // The search step adds the quotes, so a stored quote would be doubled.
  // Apostrophes, as in "we're", are fine.
  it("stores the phrases without quote marks", () => {
    for (const phrase of Object.values(PRESETS).flat()) {
      expect(phrase).not.toMatch(/["“”]/);
    }
  });
});
