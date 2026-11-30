// The shape of the two fixture files, shared by the judge script and its test.
import { z } from "zod";
import { LifeEvent, Level } from "@/generated/prisma/enums";

export const postsSchema = z.array(
  z.object({
    id: z.number().int(),
    // reworded: based on a real post. written: made up from scratch.
    origin: z.enum(["reworded", "written"]),
    authorHandle: z.string(),
    authorName: z.string(),
    uri: z.string(),
    url: z.string(),
    postedAt: z.iso.date(),
    text: z.string(),
    // A note for the person labelling. The judge script never reads it.
    ambiguous: z.string().optional(),
  }),
);

// A label that is filled in. A lead needs a level and a life event. A non-lead
// has no life event, and may have a level to mark a post nobody should write to.
export const labelSchema = z
  .object({
    id: z.number().int(),
    lead: z.boolean(),
    level: z.enum(Level).nullable(),
    lifeEvent: z.enum(LifeEvent).nullable(),
    note: z.string().optional(),
  })
  .refine(
    (label) =>
      label.lead
        ? label.level !== null && label.lifeEvent !== null
        : label.lifeEvent === null,
    "A lead needs level and lifeEvent. A non-lead needs lifeEvent null.",
  );

export type Label = z.infer<typeof labelSchema>;
