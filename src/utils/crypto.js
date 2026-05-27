import crypto from "node:crypto";
import { config } from "../config/index.js";

const key = Buffer.from(config.encryptionKey.padEnd(64, "0").slice(0, 64), "hex");

export function encryptJson(value) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const payload = Buffer.from(JSON.stringify(value), "utf8");
  const encrypted = Buffer.concat([cipher.update(payload), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("hex")}:${tag.toString("hex")}:${encrypted.toString("hex")}`;
}

export function decryptJson(encoded) {
  const [ivHex, tagHex, encryptedHex] = String(encoded).split(":");
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, Buffer.from(ivHex, "hex"));
  decipher.setAuthTag(Buffer.from(tagHex, "hex"));
  const decrypted = Buffer.concat([decipher.update(Buffer.from(encryptedHex, "hex")), decipher.final()]);
  return JSON.parse(decrypted.toString("utf8"));
}

export function sha256(value) {
  return crypto.createHash("sha256").update(String(value)).digest("hex");
}
