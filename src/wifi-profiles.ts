import { randomBytes } from "node:crypto";
import { createServer } from "node:http";

// A profile holds a password, so its link stops working after this long.
const lifetime = Temporal.Duration.from({ minutes: 30 });

// The profiles an iPhone may download, each under a token nobody can guess. They are kept in memory, so they
// are gone after a restart, and /wifi makes a new one.
export const createWifiProfiles = () => {
  const profiles = new Map<string, { profile: string | Buffer; expiresAt: Temporal.Instant }>();

  const dropExpired = () => {
    const now = Temporal.Now.instant();
    for (const [token, { expiresAt }] of profiles) {
      if (Temporal.Instant.compare(now, expiresAt) >= 0) {
        profiles.delete(token);
      }
    }
  };

  return {
    // Answers the token to download the profile with, and when it stops working.
    offer: (profile: string | Buffer) => {
      dropExpired();
      const token = randomBytes(24).toString("base64url");
      const expiresAt = Temporal.Now.instant().add(lifetime);
      profiles.set(token, { profile, expiresAt });
      return { token, expiresAt };
    },
    find: (token: string) => {
      dropExpired();
      return profiles.get(token)?.profile;
    },
  };
};

export const toProfilePath = (token: string) => `/wifi/${token}.mobileconfig`;

// Serves the profiles and nothing else: this is the one part of the bot that the internet reaches.
export const createWifiProfileServer = (profiles: ReturnType<typeof createWifiProfiles>) =>
  createServer((request, response) => {
    const token = /^\/wifi\/([\w-]+)\.mobileconfig$/.exec(request.url ?? "")?.[1];
    const profile = request.method === "GET" && token !== undefined ? profiles.find(token) : undefined;
    if (profile === undefined) {
      response.writeHead(404).end();
      return;
    }
    response
      .writeHead(200, {
        // Safari offers to install what comes with this type.
        "Content-Type": "application/x-apple-aspen-config",
        "Content-Disposition": 'attachment; filename="wifi.mobileconfig"',
        "Cache-Control": "no-store",
      })
      .end(profile);
  });
