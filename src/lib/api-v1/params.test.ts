import { describe, expect, it } from "vitest";
import { parsePagination } from "@/lib/api-v1/params";

function params(query: string): URLSearchParams {
  return new URLSearchParams(query);
}

describe("parsePagination", () => {
  it("uses defaults when limit and offset are absent", () => {
    expect(parsePagination(params(""))).toEqual({
      ok: true,
      value: { limit: 50, offset: 0 },
    });
  });

  it("parses valid bounds and trims whitespace", () => {
    expect(parsePagination(params("limit=1&offset=0"))).toEqual({
      ok: true,
      value: { limit: 1, offset: 0 },
    });
    expect(parsePagination(params("limit=%20100%20&offset=25"))).toEqual({
      ok: true,
      value: { limit: 100, offset: 25 },
    });
  });

  it("rejects invalid limit values", () => {
    for (const value of ["0", "101", "-1", "1.5", "abc", "", "  ", "1e2"]) {
      const result = parsePagination(params(`limit=${encodeURIComponent(value)}`));
      expect(result.ok).toBe(false);
      if (result.ok) continue;
      expect(result.errors.limit).toBe("Параметр limit должен быть целым числом от 1 до 100.");
      expect(result.errors.offset).toBeUndefined();
    }
  });

  it("rejects invalid offset values", () => {
    for (const value of ["-1", "1.5", "abc", "", "  ", "1e2", "9007199254740992"]) {
      const result = parsePagination(params(`offset=${encodeURIComponent(value)}`));
      expect(result.ok).toBe(false);
      if (result.ok) continue;
      expect(result.errors.offset).toBe("Параметр offset должен быть целым числом не меньше 0.");
      expect(result.errors.limit).toBeUndefined();
    }
  });

  it("reports both invalid parameters together", () => {
    expect(parsePagination(params("limit=0&offset=-5"))).toEqual({
      ok: false,
      errors: {
        limit: "Параметр limit должен быть целым числом от 1 до 100.",
        offset: "Параметр offset должен быть целым числом не меньше 0.",
      },
    });
  });
});
