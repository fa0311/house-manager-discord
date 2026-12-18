import { expect, it } from "vitest";
import { toQrPng, toWifiUri } from "../src/wifi-qr.js";

it("describes a Wi-Fi that asks for an ID and a password", () => {
  expect(toWifiUri({ ssid: "guest", id: "someone", password: "correct-horse" })).toBe(
    "WIFI:T:WPA2-EAP;S:guest;E:PEAP;PH2:MSCHAPV2;I:someone;P:correct-horse;;",
  );
});

it("escapes the characters that would end a value", () => {
  expect(toWifiUri({ ssid: 'my;"wifi"', id: "a:b,c", password: "back\\slash" })).toBe(
    'WIFI:T:WPA2-EAP;S:my\\;\\"wifi\\";E:PEAP;PH2:MSCHAPV2;I:a\\:b\\,c;P:back\\\\slash;;',
  );
});

it("draws the QR code as a PNG", async () => {
  const png = await toQrPng("WIFI:T:WPA2-EAP;S:guest;;");

  expect(png.subarray(0, 8)).toEqual(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
});
