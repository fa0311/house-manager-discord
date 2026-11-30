import { StatusRowsSchema } from "./status.js";

type HomeAssistantOptions = {
  url: string;
  token: string;
};

// Entities that have a value, each split into its device, its name within that device and its state
// in the language Home Assistant is set to.
const statusTemplate = `{% set ns = namespace(rows=[]) -%}
{% for entity in entities if has_value(entity) -%}
{% set device = device_attr(entity, "name_by_user") or device_attr(entity, "name") -%}
{% set unit = state_attr(entity, "unit_of_measurement") -%}
{% set ns.rows = ns.rows + [{
  "device": device,
  "name": state_attr(entity, "friendly_name") | replace(device, "") | trim,
  "state": state_translated(entity) ~ ((" " ~ unit) if unit else ""),
}] -%}
{% endfor -%}
{{ ns.rows | to_json }}`;

export const createHomeAssistant = ({ url, token }: HomeAssistantOptions) => {
  const post = async (path: string, body: unknown) => {
    const response = await fetch(new URL(path, url), {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) {
      throw new Error(`Home Assistant answered ${response.status} to ${path}: ${await response.text()}`);
    }
    return response;
  };

  return {
    lock: async (entity: string) => {
      await post("/api/services/lock/lock", { entity_id: entity });
    },
    unlock: async (entity: string) => {
      await post("/api/services/lock/unlock", { entity_id: entity });
    },
    status: async (entities: string[]) => {
      const response = await post("/api/template", { template: statusTemplate, variables: { entities } });
      return StatusRowsSchema.parse(await response.json());
    },
  };
};
