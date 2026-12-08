import { describe, expect, it } from "vitest";
import { staleVouchers, voucherWithCode } from "../src/voucher-filter.js";

describe("staleVouchers", () => {
  it("drops the fraction of a second, which the API refuses", () => {
    expect(staleVouchers(Temporal.Instant.from("2026-12-08T03:00:00.123456789Z"))).toBe(
      "or(expired.eq(true),and(authorizedGuestCount.eq(0),createdAt.lt(2026-12-08T03:00:00Z)))",
    );
  });
});

describe("voucherWithCode", () => {
  it("quotes the code", () => {
    expect(voucherWithCode("4861409510")).toBe("code.eq('4861409510')");
  });

  it("keeps a quote in the code inside the string", () => {
    expect(voucherWithCode("1') or id.ne('")).toBe("code.eq('1'') or id.ne(''')");
  });
});
