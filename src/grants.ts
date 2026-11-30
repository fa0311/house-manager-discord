export const createGrants = () => {
  const expirations = new Map<string, Temporal.Instant>();

  return {
    grant: (userId: string, duration: Temporal.Duration) => {
      const expiresAt = Temporal.Now.instant().add(duration);
      expirations.set(userId, expiresAt);
      return expiresAt;
    },
    isGranted: (userId: string) => {
      const expiresAt = expirations.get(userId);
      return expiresAt !== undefined && Temporal.Instant.compare(Temporal.Now.instant(), expiresAt) < 0;
    },
  };
};
