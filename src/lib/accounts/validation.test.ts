import { describe, expect, it } from "vitest";
import {
  PASSWORD_MAX,
  PASSWORD_MIN,
  USERNAME_MAX,
  USERNAME_MIN,
  parseLoginInput,
  parsePasswordChangeInput,
  parseRegisterInput,
} from "@/lib/accounts/validation";

describe("account validation constants", () => {
  it("exposes the documented limits", () => {
    expect(USERNAME_MIN).toBe(3);
    expect(USERNAME_MAX).toBe(20);
    expect(PASSWORD_MIN).toBe(8);
    expect(PASSWORD_MAX).toBe(128);
  });
});

describe("parseRegisterInput", () => {
  it("accepts a valid username and lowercases the uniqueness key", () => {
    const result = parseRegisterInput({ username: "Steve_1", password: "secret123" });
    expect(result).toEqual({
      success: true,
      data: { username: "Steve_1", usernameKey: "steve_1", password: "secret123" },
    });
  });

  it("trims the username but keeps the password verbatim", () => {
    const result = parseRegisterInput({ username: "  Steve_1  ", password: " pass word " });
    expect(result.success && result.data.username).toBe("Steve_1");
    expect(result.success && result.data.usernameKey).toBe("steve_1");
    expect(result.success && result.data.password).toBe(" pass word ");
  });

  it("rejects usernames that are too short, too long, non-string or have invalid characters", () => {
    for (const username of ["ab", "a".repeat(21), "steve-1", "steve 1", "стив", "steve\n1", 123, null, undefined]) {
      const result = parseRegisterInput({ username, password: "secret123" });
      expect(result.success, String(username)).toBe(false);
      if (!result.success) {
        expect(result.errors.username, String(username)).toMatch(/[А-Яа-я]/);
        expect(result.errors.password).toBeUndefined();
      }
    }
  });

  it("accepts boundary usernames", () => {
    expect(parseRegisterInput({ username: "abc", password: "secret123" }).success).toBe(true);
    expect(parseRegisterInput({ username: "a".repeat(20), password: "secret123" }).success).toBe(true);
  });

  it("enforces password minimum and maximum before hashing", () => {
    for (const password of ["1234567", "a".repeat(129), "", 12345678, null]) {
      const result = parseRegisterInput({ username: "Steve_1", password });
      expect(result.success, String(password)).toBe(false);
      if (!result.success) {
        expect(result.errors.password).toMatch(/[А-Яа-я]/);
        expect(result.errors.username).toBeUndefined();
      }
    }
    expect(parseRegisterInput({ username: "Steve_1", password: "a".repeat(8) }).success).toBe(true);
    expect(parseRegisterInput({ username: "Steve_1", password: "a".repeat(128) }).success).toBe(true);
  });

  it("reports both field errors for a non-object input", () => {
    for (const input of [null, undefined, "Steve_1", []]) {
      const result = parseRegisterInput(input);
      expect(result.success, JSON.stringify(input)).toBe(false);
      if (!result.success) {
        expect(result.errors.username).toBeTruthy();
        expect(result.errors.password).toBeTruthy();
      }
    }
  });
});

describe("parseLoginInput", () => {
  it("returns a generic form error only for a non-object shape", () => {
    for (const input of [null, undefined, "Steve_1", 42, []]) {
      const result = parseLoginInput(input);
      expect(result.success, JSON.stringify(input)).toBe(false);
      if (!result.success) {
        expect(result.errors.form).toBeTruthy();
        expect(result.errors.form).toMatch(/[А-Яа-я]/);
        expect(result.errors.username).toBeUndefined();
        expect(result.errors.password).toBeUndefined();
      }
    }
  });

  it("returns field errors (not a form error) for invalid fields", () => {
    const result = parseLoginInput({ username: "x", password: "" });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.errors.form).toBeUndefined();
      expect(result.errors.username).toBeTruthy();
      expect(result.errors.password).toBeTruthy();
    }
  });

  it("accepts valid credentials and computes the lowercase key", () => {
    const result = parseLoginInput({ username: "Steve_1", password: "secret123" });
    expect(result).toEqual({
      success: true,
      data: { username: "Steve_1", usernameKey: "steve_1", password: "secret123" },
    });
  });

  it("allows short passwords on login but rejects passwords over 128 characters", () => {
    expect(parseLoginInput({ username: "Steve_1", password: "x" }).success).toBe(true);
    const tooLong = parseLoginInput({ username: "Steve_1", password: "a".repeat(129) });
    expect(tooLong.success).toBe(false);
    if (!tooLong.success) {
      expect(tooLong.errors.password).toBeTruthy();
      expect(tooLong.errors.form).toBeUndefined();
    }
  });
});

describe("parsePasswordChangeInput", () => {
  it("accepts valid current and new passwords", () => {
    const result = parsePasswordChangeInput({
      currentPassword: "old-password",
      newPassword: "new-password",
    });
    expect(result).toEqual({
      success: true,
      data: { currentPassword: "old-password", newPassword: "new-password" },
    });
  });

  it("reports missing current password and new password length violations in Russian", () => {
    const missing = parsePasswordChangeInput({ newPassword: "new-password" });
    expect(missing.success).toBe(false);
    if (!missing.success) {
      expect(missing.errors.currentPassword).toMatch(/[А-Яа-я]/);
      expect(missing.errors.newPassword).toBeUndefined();
    }

    for (const newPassword of ["short", "a".repeat(129), 12345678]) {
      const result = parsePasswordChangeInput({ currentPassword: "old-password", newPassword });
      expect(result.success, String(newPassword)).toBe(false);
      if (!result.success) {
        expect(result.errors.newPassword).toMatch(/[А-Яа-я]/);
        expect(result.errors.currentPassword).toBeUndefined();
      }
    }
  });

  it("reports both errors for a non-object input", () => {
    const result = parsePasswordChangeInput(null);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.errors.currentPassword).toBeTruthy();
      expect(result.errors.newPassword).toBeTruthy();
    }
  });
});
