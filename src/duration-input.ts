import { z } from "zod";

// What a person types after /join: a count followed by m, h or d.
export const DurationInputSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^\d+[mhd]$/)
  .transform((text) => ({ amount: text.slice(0, -1), unit: text.slice(-1) }))
  .pipe(
    z.object({
      amount: z.coerce.number<string>().int().positive(),
      unit: z.enum(["m", "h", "d"]),
    }),
  )
  .transform(({ amount, unit }) => {
    switch (unit) {
      case "m":
        return Temporal.Duration.from({ minutes: amount });
      case "h":
        return Temporal.Duration.from({ hours: amount });
      // An Instant cannot be moved by calendar days, so a day is 24 hours here.
      case "d":
        return Temporal.Duration.from({ hours: amount * 24 });
    }
  });
