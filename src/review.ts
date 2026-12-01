import { z } from "zod";

// A pending request is carried by its review buttons, so it needs no storage and never expires.
// One without a duration asks for the door to be opened once.
export const ReviewSchema = z.strictObject({
  verdict: z.enum(["approve", "changeRequest"]),
  userId: z.string(),
  duration: z.codec(z.string(), z.instanceof(Temporal.Duration), {
    decode: (iso) => Temporal.Duration.from(iso),
    encode: (duration) => duration.toString(),
  }).optional(),
});

export type Review = z.infer<typeof ReviewSchema>;

export const toCustomId = (review: Review) => JSON.stringify(ReviewSchema.encode(review));

export const fromCustomId = (customId: string) => ReviewSchema.parse(JSON.parse(customId));
