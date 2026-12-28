import { describe, expect, it } from "vitest";
import { hashApiKey } from "@/lib/api-keys";

describe("hashApiKey", () => {
  it("returns a deterministic SHA-256 hex digest", () => {
    expect(hashApiKey("abc")).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    );
    expect(hashApiKey("mcm_test-key")).toBe(hashApiKey("mcm_test-key"));
  });

  it("returns different hashes for different keys and never includes the raw key", () => {
    const first = hashApiKey("mcm_first-key");
    const second = hashApiKey("mcm_second-key");
    expect(first).not.toBe(second);
    expect(first).toMatch(/^[0-9a-f]{64}$/);
    expect(first).not.toContain("mcm_first-key");
  });
});
