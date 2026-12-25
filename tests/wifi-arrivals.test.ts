import { expect, it } from "vitest";
import type { Account } from "../src/guest-radius.js";
import { arrivalsAfter } from "../src/wifi-arrivals.js";

const at = (time: string) => Temporal.Instant.from(`2026-12-25T${time}Z`);

const account = (note: string, ...joined: string[]): Account => ({
  note,
  devices: joined.map((time) => ({ password: "secret", joinedAt: at(time) })),
});

it("finds the devices that joined since, the earliest first, and counts them within their account", () => {
  const accounts = [
    ["alice", account("1001", "09:00:00", "10:00:05")],
    ["bob", account("1002", "10:00:01")],
  ] as const;

  expect(arrivalsAfter(accounts, at("10:00:00"))).toEqual([
    { username: "bob", note: "1002", joinedAt: at("10:00:01"), nth: 1 },
    { username: "alice", note: "1001", joinedAt: at("10:00:05"), nth: 2 },
  ]);
});

it("leaves out the device that joined at that very moment, which was told of already", () => {
  expect(arrivalsAfter([["alice", account("1001", "10:00:00")]], at("10:00:00"))).toEqual([]);
});
