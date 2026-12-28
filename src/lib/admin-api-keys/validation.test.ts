import { describe, expect, it } from "vitest";
import { isApiKeyId, parseCreateApiKeyInput } from "@/lib/admin-api-keys";

describe("parseCreateApiKeyInput", () => {
  it("trims and accepts a valid label", () => {
    expect(parseCreateApiKeyInput({ label: "  Лаунчер друзей  " })).toEqual({
      success: true,
      data: { label: "Лаунчер друзей" },
    });
  });

  it("accepts a label up to 100 characters", () => {
    const label = "а".repeat(100);
    expect(parseCreateApiKeyInput({ label })).toEqual({
      success: true,
      data: { label },
    });
  });

  it("rejects missing, empty, whitespace-only and non-string labels", () => {
    for (const input of [{}, { label: "" }, { label: "   " }, { label: 123 }, { label: null }, null, "bad", []]) {
      expect(parseCreateApiKeyInput(input)).toEqual({
        success: false,
        errors: { label: "Введите название ключа" },
      });
    }
  });

  it("rejects labels longer than 100 characters after trimming", () => {
    expect(parseCreateApiKeyInput({ label: ` ${"а".repeat(101)} ` })).toEqual({
      success: false,
      errors: { label: "Название ключа: максимум 100 символов" },
    });
  });
});

describe("isApiKeyId", () => {
  it("accepts UUIDs and rejects malformed ids", () => {
    expect(isApiKeyId("11111111-1111-4111-8111-111111111111")).toBe(true);
    expect(isApiKeyId("AAAAAAAA-AAAA-4AAA-8AAA-AAAAAAAAAAAA")).toBe(true);
    for (const value of ["", "not-a-uuid", "1111", "11111111-1111-4111-8111-11111111111g"]) {
      expect(isApiKeyId(value)).toBe(false);
    }
  });
});
