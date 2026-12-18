import { toBuffer } from "qrcode";

// A value ends at the next `;`, so the characters the format gives a meaning are escaped.
const escaped = (value: string) => value.replace(/[\\;,":]/g, (character) => `\\${character}`);

// What a phone reads from the QR code to join a Wi-Fi that asks for an ID and a password. `T:WPA2-EAP` is
// the only name the format has for such a Wi-Fi, WPA3-Enterprise included. The format has no field for the
// domain of the certificate.
export const toWifiUri = ({ ssid, id, password }: { ssid: string; id: string; password: string }) =>
  `WIFI:T:WPA2-EAP;S:${escaped(ssid)};E:PEAP;PH2:MSCHAPV2;I:${escaped(id)};P:${escaped(password)};;`;

export const toQrPng = (text: string) => toBuffer(text, { type: "png", errorCorrectionLevel: "M", scale: 8 });
