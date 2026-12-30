import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "@/lib/accounts/password";

describe("hashPassword", () => {
  it("returns a scrypt string with the documented parameters", async () => {
    const hash = await hashPassword("correct horse battery staple");
    expect(hash).toMatch(/^scrypt\$16384\$8\$1\$[A-Za-z0-9+/]+=*\$[A-Za-z0-9+/]+=*$/);
    const [, , , , salt, key] = hash.split("$");
    expect(Buffer.from(salt, "base64")).toHaveLength(16);
    expect(Buffer.from(key, "base64")).toHaveLength(64);
  });

  it("salts every hash so identical passwords produce different hashes", async () => {
    const first = await hashPassword("secret123");
    const second = await hashPassword("secret123");
    expect(first).not.toBe(second);
  });

  it("never includes the plaintext password", async () => {
    const hash = await hashPassword("secret123");
    expect(hash).not.toContain("secret123");
  });
});

describe("verifyPassword", () => {
  it("accepts the right password and rejects a wrong one", async () => {
    const hash = await hashPassword("secret123");
    await expect(verifyPassword("secret123", hash)).resolves.toBe(true);
    await expect(verifyPassword("secret124", hash)).resolves.toBe(false);
    await expect(verifyPassword("", hash)).resolves.toBe(false);
  });

  it("supports unicode and spaces in passwords", async () => {
    const password = "пароль с пробелами 🔐";
    const hash = await hashPassword(password);
    await expect(verifyPassword(password, hash)).resolves.toBe(true);
  });

  it("returns false for malformed stored hashes instead of throwing", async () => {
    const malformed = [
      "",
      "not-a-hash",
      "scrypt$16384$8$1$onlyfive",
      "bcrypt$16384$8$1$c2FsdA==$aGFzaA==",
      "scrypt$abc$8$1$c2FsdA==$aGFzaA==",
      "scrypt$16384$8$1$***$***",
      "scrypt$16384$8$1$$aGFzaA==",
    ];
    for (const stored of malformed) {
      await expect(verifyPassword("secret123", stored), stored).resolves.toBe(false);
    }
  });
});
