import { z } from "zod";

const AccountSchema = z.object({
  username: z.string(),
  password: z.string(),
  note: z.string(),
  deviceLimit: z.number(),
  // Missing until the first device joins, which is when the time limit starts to run.
  expiresAt: z
    .string()
    .transform((text) => Temporal.Instant.from(text))
    .optional(),
  devices: z.array(z.string()),
});

type AccountRequest = {
  note: string;
  timeLimit: Temporal.Duration;
  deviceLimit: number;
};

// The guest Wi-Fi accounts, which guest-radius issues, keeps and removes when their time is up.
export const createGuestRadius = (url: string) => {
  const send = (method: "GET" | "POST" | "DELETE", path: string, body?: unknown) =>
    fetch(new URL(path, url), {
      method,
      headers: { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(15_000),
    });

  const refusal = async (response: Response) =>
    new Error(`guest-radius answered ${response.status} to ${response.url}: ${await response.text()}`);

  return {
    issue: async ({ timeLimit, ...request }: AccountRequest) => {
      const response = await send("POST", "/accounts", { ...request, timeLimit: timeLimit.toString() });
      if (!response.ok) {
        throw await refusal(response);
      }
      return AccountSchema.parse(await response.json());
    },
    list: async () => {
      const response = await send("GET", "/accounts");
      if (!response.ok) {
        throw await refusal(response);
      }
      return z.array(AccountSchema).parse(await response.json());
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
