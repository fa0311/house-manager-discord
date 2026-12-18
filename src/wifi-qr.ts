import { toBuffer } from "qrcode";

export const toQrPng = (text: string) => toBuffer(text, { type: "png", errorCorrectionLevel: "M", scale: 8 });
