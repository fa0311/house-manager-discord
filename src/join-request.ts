import { z } from "zod";

// A pending request is carried by its LGTM button, so it needs no storage and never expires.
export const JoinRequestSchema = z.strictObject({
  userId: z.string(),
  duration: z.codec(z.string(), z.instanceof(Temporal.Duration), {
    decode: (iso) => Temporal.Duration.from(iso),
    encode: (duration) => duration.toString(),
  }),
});

export type JoinRequest = z.infer<typeof JoinRequestSchema>;

export const toCustomId = (request: JoinRequest) => JSON.stringify(JoinRequestSchema.encode(request));

export const fromCustomId = (customId: string) => JoinRequestSchema.parse(JSON.parse(customId));
