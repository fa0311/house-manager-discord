import { expect, it } from "vitest";
import { toQrPng } from "../src/wifi-qr.js";

it("draws the QR code as a PNG", async () => {
  const png = await toQrPng("WIFI:T:WPA2-EAP;S:guest;;");

  expect(png.subarray(0, 8)).toEqual(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
});
