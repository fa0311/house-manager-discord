import type { Account, HistoryEvent } from "./guest-radius.js";

// What to tell of an event of guest-radius: something only when a device joined an account for the first
// time, and the account still has it. `nth` counts the devices of the account up to this one.
export const toArrival = (event: HistoryEvent, accounts: readonly (readonly [string, Account])[]) => {
  if (event.event !== "joined" || event.first !== true) {
    return undefined;
  }
  const account = accounts.find(([username]) => username === event.username)?.[1];
  const index = account?.devices.findIndex(({ device }) => device === event.device) ?? -1;
  return account === undefined || index === -1
    ? undefined
    : { username: event.username, note: account.note, nth: index + 1 };
};
