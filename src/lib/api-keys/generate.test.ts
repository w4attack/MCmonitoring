import { describe, expect, it } from "vitest";
import { generateApiKey, hashApiKey } from "@/lib/api-keys";

describe("generateApiKey", () => {
  it("creates an mcm_ key with 32 random bytes, an 8-char prefix and a matching hash", () => {
    const generated = generateApiKey();
    expect(generated.rawKey).toMatch(/^mcm_[A-Za-z0-9_-]{43}$/);
    expect(generated.keyPrefix).toBe(generated.rawKey.slice(0, 8));
    expect(generated.keyPrefix).toHaveLength(8);
    expect(generated.keyHash).toBe(hashApiKey(generated.rawKey));
    expect(generated.keyHash).toMatch(/^[0-9a-f]{64}$/);
    expect(generated.keyHash).not.toBe(generated.rawKey);
  });

  it("generates unique keys", () => {
    const keys = new Set(Array.from({ length: 20 }, () => generateApiKey().rawKey));
    expect(keys.size).toBe(20);
  });
});
