import { expect, it } from "vitest";
import type { Account } from "../src/guest-radius.js";
import { toArrival } from "../src/wifi-arrival.js";

const joinedAt = Temporal.Instant.from("2026-12-25T10:00:00Z");
const accounts: [string, Account][] = [
  [
    "alice",
    {
      note: "1001:2002",
      devices: [
        { device: "aaaaaaaaaaaa", password: "one", joinedAt },
        { device: "bbbbbbbbbbbb", password: "two", joinedAt },
      ],
    },
  ],
];

it("tells of a device that is new to its account, with the note of the account and which device it is", () => {
  expect(toArrival({ event: "joined", username: "alice", device: "bbbbbbbbbbbb", first: true }, accounts)).toEqual({
    username: "alice",
    note: "1001:2002",
    nth: 2,
  });
});

it("tells nothing of a device that joins again, nor of anything else that happens", () => {
  expect(toArrival({ event: "joined", username: "alice", device: "aaaaaaaaaaaa", first: false }, accounts)).toBeUndefined();
  expect(toArrival({ event: "joined", username: "alice", device: "aaaaaaaaaaaa" }, accounts)).toBeUndefined();
  expect(toArrival({ event: "issued", username: "alice" }, accounts)).toBeUndefined();
});

it("tells nothing of a device the account no longer has", () => {
  expect(toArrival({ event: "joined", username: "bob", device: "aaaaaaaaaaaa", first: true }, accounts)).toBeUndefined();
  expect(toArrival({ event: "joined", username: "alice", device: "cccccccccccc", first: true }, accounts)).toBeUndefined();
});
