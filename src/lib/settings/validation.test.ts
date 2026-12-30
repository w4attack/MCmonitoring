import { describe, expect, it } from "vitest";
import { parseDisplayMetricsInput, parseSubmissionContactModeInput } from "@/lib/settings";

const VALID = {
  uptime: true,
  avgPlayers: false,
  peakPlayers: true,
  playersCount: false,
  lastCheck: true,
};

describe("parseDisplayMetricsInput", () => {
  it("accepts a complete boolean object", () => {
    expect(parseDisplayMetricsInput(VALID)).toEqual({ success: true, data: VALID });
  });

  it("rejects non-object input with errors for every toggle", () => {
    for (const input of [null, undefined, "all", [], 1]) {
      const result = parseDisplayMetricsInput(input);
      expect(result.success).toBe(false);
      if (result.success) continue;
      expect(Object.keys(result.errors).sort()).toEqual([
        "avgPlayers",
        "lastCheck",
        "peakPlayers",
        "playersCount",
        "uptime",
      ]);
      expect(result.errors.uptime).toContain("Аптайм");
    }
  });

  it("rejects missing, wrong-type and extra values per field", () => {
    const result = parseDisplayMetricsInput({
      uptime: "yes",
      avgPlayers: 0,
      peakPlayers: true,
      playersCount: null,
    });
    expect(result.success).toBe(false);
    if (result.success) return;
    expect(result.errors).toEqual({
      uptime: "Некорректное значение настройки «Аптайм»",
      avgPlayers: "Некорректное значение настройки «Средний онлайн»",
      peakPlayers: "Некорректное значение настройки «Пик онлайна»",
      playersCount: "Некорректное значение настройки «Игроки онлайн»",
      lastCheck: "Некорректное значение настройки «Последняя проверка»",
    });
  });

  it("does not accept truthy strings or numbers as enabled toggles", () => {
    const result = parseDisplayMetricsInput({
      ...VALID,
      peakPlayers: "true",
    });
    expect(result.success).toBe(false);
  });
});

describe("parseSubmissionContactModeInput", () => {
  it("accepts each valid mode in a mode object", () => {
    for (const mode of ["optional", "hidden", "required"]) {
      expect(parseSubmissionContactModeInput({ mode })).toEqual({ success: true, data: mode });
    }
  });

  it("rejects unknown, null, missing and non-object input", () => {
    const error = "Некорректное значение настройки «Почта в заявках»";
    for (const input of [
      { mode: "public" },
      { mode: null },
      {},
      { mode: 1 },
      null,
      undefined,
      "optional",
      [],
    ]) {
      expect(parseSubmissionContactModeInput(input)).toEqual({ success: false, error });
    }
  });
});
