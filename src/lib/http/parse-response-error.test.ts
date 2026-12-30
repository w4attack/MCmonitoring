import { describe, expect, it } from "vitest";
import { parseResponseError } from "@/lib/http/parse-response-error";

describe("parseResponseError", () => {
  it("handles non-object payloads", () => {
    expect(parseResponseError(null)).toEqual({ error: null, errors: {} });
    expect(parseResponseError(undefined)).toEqual({ error: null, errors: {} });
    expect(parseResponseError("bad")).toEqual({ error: null, errors: {} });
    expect(parseResponseError(42)).toEqual({ error: null, errors: {} });
    expect(parseResponseError([])).toEqual({ error: null, errors: {} });
  });

  it("reads a top-level error string", () => {
    expect(parseResponseError({ error: "Неверный пароль" })).toEqual({
      error: "Неверный пароль",
      errors: {},
    });
  });

  it("reads field errors and ignores non-string values", () => {
    expect(
      parseResponseError({
        errors: { username: "Занято", password: "Короткий", extra: 5, flag: true },
      }),
    ).toEqual({
      error: null,
      errors: { username: "Занято", password: "Короткий" },
    });
  });

  it("ignores errors that are arrays or non-objects", () => {
    expect(parseResponseError({ errors: ["a", "b"] })).toEqual({ error: null, errors: {} });
    expect(parseResponseError({ errors: "bad" })).toEqual({ error: null, errors: {} });
  });

  it("reads mixed shapes", () => {
    expect(
      parseResponseError({ error: "Ошибка", errors: { username: "Занято" }, ok: false }),
    ).toEqual({
      error: "Ошибка",
      errors: { username: "Занято" },
    });
  });
});
