import { z } from "zod";
import { toServerSentEvents } from "./sse.js";

const AccountSchema = z.object({
  note: z.string(),
  // The password for the next device, until a device joins with it.
  pending: z.object({ password: z.string() }).optional(),
  devices: z.array(
    z.object({
      // The MAC address, as twelve hex digits.
      device: z.string(),
      password: z.string(),
      joinedAt: z.string().transform((text) => Temporal.Instant.from(text)),
    }),
  ),
});

export type Account = z.infer<typeof AccountSchema>;

// A line of the history of guest-radius: that an account was issued or revoked, that a device joined.
// `first` is there when a device joined, and true when the device is new to its account.
const HistoryEventSchema = z.object({
  event: z.string(),
  username: z.string(),
  device: z.string().optional(),
  first: z.boolean().optional(),
});

export type HistoryEvent = z.infer<typeof HistoryEventSchema>;

// guest-radius says something every 30 seconds, so a connection that is quiet for longer than this is dead.
const quietAtMost = 75_000;

// What a phone joins the Wi-Fi by without the guest typing anything.
const InvitationSchema = z.object({
  // For a QR code an Android phone reads the Wi-Fi from, with the ID and the password.
  wifi: z.string(),
  // Where an iPhone, which reads no such QR code, downloads its profile, and until when.
  profile: z.object({
    url: z.url(),
    expiresAt: z.string().transform((text) => Temporal.Instant.from(text)),
  }),
});

// The guest Wi-Fi accounts, which guest-radius keeps by username until they are revoked.
export const createGuestRadius = (url: string) => {
  const send = (method: "GET" | "PUT" | "POST" | "DELETE", path: string, body?: unknown) =>
    fetch(new URL(path, url), {
      method,
      headers: { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(15_000),
    });

  const refusal = async (response: Response) =>
    new Error(`guest-radius answered ${response.status} to ${response.url}: ${await response.text()}`);

  return {
    // Gives the username a password for its next device, unless one is still waiting for a device.
    // Answers the account and whether the password is new.
    issue: async (username: string, note: string) => {
      const response = await send("PUT", `/accounts/${encodeURIComponent(username)}`, { note });
      if (!response.ok) {
        throw await refusal(response);
      }
      // What comes back always has a pending password: the new one, or the one that was waiting.
      const account = AccountSchema.required({ pending: true }).parse(await response.json());
      return { account, issued: response.status === 201 };
    },
    // Asks for the ways to join with the password that waits for a device, which `issue` has just made sure of.
    invite: async (username: string) => {
      const response = await send("POST", `/accounts/${encodeURIComponent(username)}/invitation`);
      if (!response.ok) {
        throw await refusal(response);
      }
      return InvitationSchema.parse(await response.json());
    },
    // What happens to the accounts from now on, as it happens, each with the ID to come back with. Given
    // the ID that was got last, what has happened since comes first. Ends when the connection does.
    listen: async (lastEventId: string | undefined) => {
      const controller = new AbortController();
      const quiet = setTimeout(() => controller.abort(new Error("guest-radius has been quiet for too long")), quietAtMost);
      const response = await fetch(new URL("/events", url), {
        headers: lastEventId === undefined ? {} : { "Last-Event-ID": lastEventId },
        signal: controller.signal,
      }).catch((error: unknown) => {
        clearTimeout(quiet);
        throw error;
      });
      const { body } = response;
      if (!response.ok || body === null) {
        clearTimeout(quiet);
        throw await refusal(response);
      }

      return (async function* () {
        try {
          const heard = (async function* () {
            for await (const chunk of body.pipeThrough(new TextDecoderStream())) {
              quiet.refresh();
              yield chunk;
            }
          })();
          for await (const { id, data } of toServerSentEvents(heard)) {
            yield { id, event: HistoryEventSchema.parse(JSON.parse(data)) };
          }
        } finally {
          clearTimeout(quiet);
          controller.abort();
        }
      })();
    },

    list: async () => {
      const response = await send("GET", "/accounts");
      if (!response.ok) {
        throw await refusal(response);
      }
      return Object.entries(z.record(z.string(), AccountSchema).parse(await response.json()));
    },
    // Answers whether there was such an account.
    revoke: async (username: string) => {
      const response = await send("DELETE", `/accounts/${encodeURIComponent(username)}`);
      if (response.status === 404) {
        return false;
      }
      if (!response.ok) {
        throw await refusal(response);
      }
      return true;
    },
  };
};
