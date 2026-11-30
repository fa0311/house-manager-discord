type UnlockOptions = {
  url: string;
  token: string;
  entity: string;
};

export const unlock = async ({ url, token, entity }: UnlockOptions) => {
  const response = await fetch(new URL("/api/services/lock/unlock", url), {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ entity_id: entity }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) {
    throw new Error(`Home Assistant answered ${response.status} to unlock ${entity}: ${await response.text()}`);
  }
};
