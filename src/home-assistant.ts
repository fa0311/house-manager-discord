type HomeAssistantOptions = {
  url: string;
  token: string;
};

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
  };

  return {
    lock: async (entity: string) => {
      await post("/api/services/lock/lock", { entity_id: entity });
    },
    unlock: async (entity: string) => {
      await post("/api/services/lock/unlock", { entity_id: entity });
    },
  };
};
