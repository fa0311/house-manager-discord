import { z } from "zod";

const AccountSchema = z.object({
  note: z.string(),
  // The password for the next device, until a device joins with it.
  pending: z.object({ password: z.string() }).optional(),
  devices: z.array(
    z.object({
      password: z.string(),
      joinedAt: z.string().transform((text) => Temporal.Instant.from(text)),
    }),
  ),
});

export type Account = z.infer<typeof AccountSchema>;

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
