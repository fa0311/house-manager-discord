import { expect, it } from "vitest";
import { toEmbedFields } from "../src/status.js";

it("gathers the entities of a device into one field, in the order given", () => {
  const fields = toEmbedFields([
    { device: "Door", name: "", state: "Locked" },
    { device: "Sensor", name: "Temperature", state: "23.7 °C" },
    { device: "Door", name: "Contact", state: "Closed" },
  ]);

  expect(fields).toEqual([
    { name: "Door", value: "**Locked**\nContact **Closed**", inline: true },
    { name: "Sensor", value: "Temperature **23.7 °C**", inline: true },
  ]);
});
