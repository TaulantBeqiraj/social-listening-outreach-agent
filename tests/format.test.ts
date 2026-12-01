import { describe, expect, it } from "vitest";
import { avatarInitial } from "@/lib/format";

describe("avatarInitial", () => {
  it("returns the first letter in upper case", () => {
    expect(avatarInitial("maya")).toBe("M");
  });

  it("skips a leading emoji instead of cutting it in half", () => {
    // "🌸" is two UTF-16 units; charAt(0) returned a lone "\uD83C".
    expect(avatarInitial("🌸 Anna")).toBe("A");
  });

  it("keeps a letter outside the basic plane whole", () => {
    // A letter that is also two UTF-16 units (Mathematical bold A).
    expect(avatarInitial("𝐀lex")).toBe("𝐀");
  });

  it("accepts letters with accents and digits", () => {
    expect(avatarInitial("élodie")).toBe("É");
    expect(avatarInitial("2fast")).toBe("2");
  });

  it("returns null when there is no letter or digit", () => {
    expect(avatarInitial("🌸🌸")).toBeNull();
    expect(avatarInitial("")).toBeNull();
  });
});
