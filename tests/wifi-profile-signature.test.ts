import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, expect, it } from "vitest";
import { createProfileSigner } from "../src/wifi-profile-signature.js";

const directory = mkdtempSync(join(tmpdir(), "wifi-profile-signature-"));
const certificate = join(directory, "certificate.crt");
const key = join(directory, "privatekey.key");

beforeAll(() => {
  execFileSync(
    "openssl",
    ["req", "-x509", "-newkey", "ec", "-pkeyopt", "ec_paramgen_curve:prime256v1", "-nodes", "-subj", "/CN=wifi.example.com"]
      .concat(["-days", "1", "-keyout", key, "-out", certificate]),
    { stdio: "ignore" },
  );
});

afterAll(() => {
  rmSync(directory, { recursive: true });
});

it("wraps the profile in a signature of the certificate", async () => {
  const signed = await createProfileSigner({ certificate, key })("<plist/>");
  const signedFile = join(directory, "signed.mobileconfig");
  writeFileSync(signedFile, signed);

  const profile = execFileSync("openssl", ["smime", "-verify", "-inform", "der", "-in", signedFile, "-CAfile", certificate]);
  expect(profile.toString()).toBe("<plist/>");
});

it("says why when it cannot sign", async () => {
  const sign = createProfileSigner({ certificate: join(directory, "missing.crt"), key });

  await expect(sign("<plist/>")).rejects.toThrow("openssl could not sign the profile");
});
