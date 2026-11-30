export const createGrants = () => {
  const expirations = new Map<string, Temporal.Instant>();

  const active = () => {
    const now = Temporal.Now.instant();
    return [...expirations]
      .filter(([, expiresAt]) => Temporal.Instant.compare(now, expiresAt) < 0)
      .map(([userId, expiresAt]) => ({ userId, expiresAt }));
  };

  return {
    grant: (userId: string, duration: Temporal.Duration) => {
      const expiresAt = Temporal.Now.instant().add(duration);
      expirations.set(userId, expiresAt);
      return expiresAt;
    },
    revoke: (userId: string) => {
      expirations.delete(userId);
    },
    isGranted: (userId: string) => active().some((grant) => grant.userId === userId),
    active,
  };
};
