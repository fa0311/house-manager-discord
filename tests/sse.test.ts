import { expect, it } from "vitest";
import { toServerSentEvents } from "../src/sse.js";

const read = async (...chunks: string[]) =>
  Array.fromAsync(
    toServerSentEvents(
      (async function* () {
        yield* chunks;
      })(),
    ),
  );

it("reads each event with its ID, however the text is cut into pieces", async () => {
  expect(await read("data: one\nid: 1\n\nda", "ta: two\nid: 2\n", "\ndata: unfinished")).toEqual([
    { id: "1", data: "one" },
    { id: "2", data: "two" },
  ]);
});

it("takes a comment for no event, and joins the lines of the data", async () => {
  expect(await read(": still here\n\ndata: first\ndata: second\n\n")).toEqual([
    { id: undefined, data: "first\nsecond" },
  ]);
});
