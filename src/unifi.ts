import { Agent, fetch } from "undici";
import { z } from "zod";

const InstantSchema = z.string().transform((text) => Temporal.Instant.from(text));

const SitesSchema = z.object({
  data: z.tuple([z.object({ id: z.string() })], z.unknown()),
});

const VoucherSchema = z.object({
  code: z.string(),
  name: z.string(),
  createdAt: InstantSchema,
  expiresAt: InstantSchema.optional(),
  authorizedGuestLimit: z.number().optional(),
  authorizedGuestCount: z.number(),
});

const CreatedSchema = z.object({ vouchers: z.tuple([VoucherSchema]) });
const ListedSchema = z.object({ data: z.array(VoucherSchema) });
const RemovedSchema = z.object({ vouchersDeleted: z.number() });

type UnifiOptions = {
  url: string;
  apiKey: string;
};

type VoucherRequest = {
  name: string;
  timeLimit: Temporal.Duration;
  guestLimit: number;
};

export const createUnifi = ({ url, apiKey }: UnifiOptions) => {
  // A UniFi gateway serves a certificate it signed itself.
  const dispatcher = new Agent({ connect: { rejectUnauthorized: false } });

  const request = async (method: "GET" | "POST" | "DELETE", path: string, body?: unknown) => {
    const response = await fetch(new URL(`/proxy/network/integration/v1${path}`, url), {
      method,
      dispatcher,
      headers: {
        "X-API-KEY": apiKey,
        "Content-Type": "application/json",
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) {
      throw new Error(`UniFi answered ${response.status} to ${method} ${path}: ${await response.text()}`);
    }
    return response.json();
  };

  // A gateway that manages itself has one site.
  const vouchersPath = async () => {
    const { data } = SitesSchema.parse(await request("GET", "/sites"));
    return `/sites/${data[0].id}/hotspot/vouchers`;
  };

  return {
    createVoucher: async ({ name, timeLimit, guestLimit }: VoucherRequest) => {
      const created = await request("POST", await vouchersPath(), {
        name,
        timeLimitMinutes: Math.round(timeLimit.total("minutes")),
        authorizedGuestLimit: guestLimit,
      });
      return CreatedSchema.parse(created).vouchers[0];
    },
    listVouchers: async () => {
      const listed = await request("GET", `${await vouchersPath()}?${new URLSearchParams({ limit: "1000" })}`);
      return ListedSchema.parse(listed).data;
    },
    // Takes a filter from voucher-filter.ts and answers how many vouchers it removed.
    removeVouchers: async (filter: string) => {
      const removed = await request("DELETE", `${await vouchersPath()}?${new URLSearchParams({ filter })}`);
      return RemovedSchema.parse(removed).vouchersDeleted;
    },
  };
};
