import { expect, it } from "vitest";
import { DurationInputSchema } from "../src/duration-input.js";

it("reads minutes, hours and days", () => {
  const seconds = (text: string) => DurationInputSchema.parse(text).total("seconds");

  expect(seconds("30m")).toBe(1800);
  expect(seconds("1h")).toBe(3600);
  expect(seconds(" 2D ")).toBe(172_800);
});

it("refuses anything else", () => {
  for (const text of ["", "1", "h", "0h", "1.5h", "-1h", "1h30m", "1w"]) {
    expect(DurationInputSchema.safeParse(text).success, text).toBe(false);
  }
});
