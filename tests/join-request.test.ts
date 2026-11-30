import { expect, it } from "vitest";
import { fromCustomId, toCustomId } from "../src/join-request.js";

it("survives the trip through a button within Discord's 100 character limit", () => {
  const customId = toCustomId({
    userId: "1234567890123456789",
    duration: Temporal.Duration.from({ hours: 720 }),
  });
  const request = fromCustomId(customId);

  expect(customId.length).toBeLessThanOrEqual(100);
  expect(request.userId).toBe("1234567890123456789");
  expect(request.duration.total("hours")).toBe(720);
});

it("refuses a button it did not make", () => {
  expect(() => fromCustomId('{"userId":"1","duration":"PT1H","extra":true}')).toThrow();
  expect(() => fromCustomId('{"userId":"1"}')).toThrow();
});
