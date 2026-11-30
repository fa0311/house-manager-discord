type LockOptions = {
  url: string;
  token: string;
  entity: string;
};

// A lock entity in Home Assistant.
export const createLock = ({ url, token, entity }: LockOptions) => {
  const call = async (service: "lock" | "unlock") => {
    const response = await fetch(new URL(`/api/services/lock/${service}`, url), {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ entity_id: entity }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) {
      throw new Error(`Home Assistant answered ${response.status} to ${service} ${entity}: ${await response.text()}`);
    }
  };

  return {
    lock: () => call("lock"),
    unlock: () => call("unlock"),
  };
};
