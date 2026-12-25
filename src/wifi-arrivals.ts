import type { Account } from "./guest-radius.js";

// The devices that joined an account for the first time after `since`, the earliest first. `nth` counts
// the devices of the account up to this one.
export const arrivalsAfter = (accounts: readonly (readonly [string, Account])[], since: Temporal.Instant) =>
  accounts
    .flatMap(([username, { note, devices }]) =>
      devices.map(({ joinedAt }, index) => ({ username, note, joinedAt, nth: index + 1 })),
    )
    .filter(({ joinedAt }) => Temporal.Instant.compare(joinedAt, since) > 0)
    .sort((one, other) => Temporal.Instant.compare(one.joinedAt, other.joinedAt));
