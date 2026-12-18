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
    MADORI_SNAP_URL: z.url(),
    GUEST_RADIUS_URL: z.url(),
    GUEST_WIFI_SSID: z.string().min(1),
    GUEST_WIFI_DOMAIN: z.string().min(1),
    PUBLIC_URL: z.url(),
    PORT: z.coerce.number().int().default(8080),
  })
  // The profiles are signed if there is a certificate to sign them with, which comes with its key.
  .and(
    z.union([
      z.object({ WIFI_PROFILE_CERTIFICATE: z.string().min(1), WIFI_PROFILE_KEY: z.string().min(1) }),
      z.object({ WIFI_PROFILE_CERTIFICATE: z.undefined(), WIFI_PROFILE_KEY: z.undefined() }),
    ]),
  )
  .parse(process.env);
