import "dotenv/config";
import { z } from "zod";

export const env = z
  .object({
    DISCORD_TOKEN: z.string().min(1),
    GUILD_ID: z.string().min(1),
    OWNER_IDS: z
      .string()
      .min(1)
      .transform((ids) => ids.split(",").map((id) => id.trim())),
    HA_URL: z.url(),
    HA_TOKEN: z.string().min(1),
    HA_LOCK_ENTITY: z.string().min(1),
    HA_STATUS_ENTITIES: z
      .string()
      .min(1)
      .transform((ids) => ids.split(",").map((id) => id.trim())),
  })
  .parse(process.env);
