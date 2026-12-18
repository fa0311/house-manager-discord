import type { AddressInfo } from "node:net";
import { afterEach, expect, it, vi } from "vitest";
import { createWifiProfileServer, createWifiProfiles, toProfilePath } from "../src/wifi-profiles.js";

afterEach(() => {
  vi.useRealTimers();
});

it("keeps a profile for half an hour", () => {
  vi.useFakeTimers();
  const profiles = createWifiProfiles();
  const { token } = profiles.offer("<plist/>");

  vi.advanceTimersByTime(29 * 60 * 1000);
  expect(profiles.find(token)).toBe("<plist/>");

  vi.advanceTimersByTime(60 * 1000);
  expect(profiles.find(token)).toBeUndefined();
});

it("serves a profile under its token and nothing else", async () => {
  const profiles = createWifiProfiles();
  const { token } = profiles.offer("<plist/>");
  const server = createWifiProfileServer(profiles).listen(0);
  const origin = `http://localhost:${(server.address() as AddressInfo).port}`;

  const found = await fetch(new URL(toProfilePath(token), origin));
  expect(found.status).toBe(200);
  expect(found.headers.get("content-type")).toBe("application/x-apple-aspen-config");
  expect(await found.text()).toBe("<plist/>");

  expect((await fetch(new URL(toProfilePath("someone-else"), origin))).status).toBe(404);
  expect((await fetch(new URL("/", origin))).status).toBe(404);
  expect((await fetch(new URL(toProfilePath(token), origin), { method: "POST" })).status).toBe(404);

  server.close();
});
