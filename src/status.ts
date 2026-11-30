import { z } from "zod";

export const StatusRowsSchema = z.array(
  z.strictObject({
    device: z.string(),
    name: z.string(),
    state: z.string(),
  }),
);

export type StatusRows = z.infer<typeof StatusRowsSchema>;

// One embed field per device. The entity that carries the device name itself has no name of its own.
export const toEmbedFields = (rows: StatusRows) =>
  [...Map.groupBy(rows, (row) => row.device)].map(([device, entities]) => ({
    name: device,
    value: entities.map(({ name, state }) => (name === "" ? `**${state}**` : `${name} **${state}**`)).join("\n"),
    inline: true,
  }));
