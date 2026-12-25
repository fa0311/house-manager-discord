import { expect, it } from "vitest";
import { fromNote, toNote } from "../src/wifi-note.js";

it("keeps who asked and where", () => {
  expect(fromNote(toNote({ userId: "1001", channelId: "2002" }))).toEqual({ userId: "1001", channelId: "2002" });
});

it("reads a note from before the channel was kept", () => {
  expect(fromNote("1001")).toEqual({ userId: "1001", channelId: undefined });
});
