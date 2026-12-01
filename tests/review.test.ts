import { expect, it } from "vitest";
import { fromCustomId, toCustomId } from "../src/review.js";

it("survives the trip through a button within the 100 character limit of Discord", () => {
  const customId = toCustomId({
    verdict: "changeRequest",
    userId: "1234567890123456789",
    duration: Temporal.Duration.from({ hours: 720 }),
  });
  const review = fromCustomId(customId);

  expect(customId.length).toBeLessThanOrEqual(100);
  expect(review.verdict).toBe("changeRequest");
  expect(review.userId).toBe("1234567890123456789");
  expect(review.duration.total("hours")).toBe(720);
});

it("carries a request to open the door once, which has no duration", () => {
  const review = fromCustomId(toCustomId({ verdict: "approve", userId: "1234567890123456789" }));

  expect(review.duration).toBeUndefined();
});

it("refuses a button it did not make", () => {
  expect(() => fromCustomId(JSON.stringify({ verdict: "lgtm", userId: "1", duration: "PT1H" }))).toThrow();
  expect(() => fromCustomId(JSON.stringify({ userId: "1", duration: "PT1H" }))).toThrow();
  expect(() => fromCustomId(JSON.stringify({ verdict: "approve", userId: "1", duration: "PT1H", extra: true }))).toThrow();
});
