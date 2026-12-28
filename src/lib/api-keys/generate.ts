import { randomBytes } from "node:crypto";
import { hashApiKey } from "./hash";

export interface GeneratedApiKey {
  rawKey: string;
  keyPrefix: string;
  keyHash: string;
}

export function generateApiKey(): GeneratedApiKey {
  const rawKey = `mcm_${randomBytes(32).toString("base64url")}`;
  return {
    rawKey,
    keyPrefix: rawKey.slice(0, 8),
    keyHash: hashApiKey(rawKey),
  };
}
