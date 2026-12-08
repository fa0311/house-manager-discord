// Filter expressions of the UniFi API, which take whole seconds and single-quoted strings.
const quote = (text: string) => `'${text.replaceAll("'", "''")}'`;

// Vouchers whose time is up, and those created before `unusedBefore` that nobody has used.
export const staleVouchers = (unusedBefore: Temporal.Instant) =>
  `or(expired.eq(true),and(authorizedGuestCount.eq(0),createdAt.lt(${unusedBefore.toString({ smallestUnit: "second" })})))`;

export const voucherWithCode = (code: string) => `code.eq(${quote(code)})`;
