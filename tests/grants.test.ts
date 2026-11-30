import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createGrants } from "../src/grants.js";

const hour = Temporal.Duration.from({ hours: 1 });

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

it("lets only the granted user in, and only until the grant runs out", () => {
  const grants = createGrants();
  expect(grants.isGranted("a")).toBe(false);

  grants.grant("a", hour);
  vi.advanceTimersByTime(3_599_999);
  expect(grants.isGranted("a")).toBe(true);
  expect(grants.isGranted("b")).toBe(false);

  vi.advanceTimersByTime(1);
  expect(grants.isGranted("a")).toBe(false);
});

it("replaces an earlier grant instead of extending it", () => {
  const grants = createGrants();
  grants.grant("a", Temporal.Duration.from({ hours: 5 }));
  grants.grant("a", hour);

  vi.advanceTimersByTime(3_600_000);
  expect(grants.isGranted("a")).toBe(false);
});

it("takes a grant back", () => {
  const grants = createGrants();
  grants.grant("a", hour);
  grants.grant("b", hour);
  grants.revoke("a");

  expect(grants.isGranted("a")).toBe(false);
  expect(grants.isGranted("b")).toBe(true);
});

it("lists the grants still running with when they end", () => {
  const grants = createGrants();
  grants.grant("short", hour);
  const expiresAt = grants.grant("long", Temporal.Duration.from({ hours: 2 }));

  vi.advanceTimersByTime(3_600_000);
  expect(grants.active()).toEqual([{ userId: "long", expiresAt }]);
});

it("keeps separate books per instance", () => {
  const grants = createGrants();
  grants.grant("a", hour);

  expect(createGrants().isGranted("a")).toBe(false);
});
