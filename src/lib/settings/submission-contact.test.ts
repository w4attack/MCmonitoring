import { describe, expect, it } from "vitest";
import {
  DEFAULT_SUBMISSION_CONTACT_MODE,
  SUBMISSION_CONTACT_MODES,
  SUBMISSION_CONTACT_OPTIONS,
  parseSubmissionContactMode,
} from "@/lib/settings";

describe("submission contact mode constants", () => {
  it("exposes the three modes in a stable order with optional default", () => {
    expect(SUBMISSION_CONTACT_MODES).toEqual(["optional", "hidden", "required"]);
    expect(DEFAULT_SUBMISSION_CONTACT_MODE).toBe("optional");
  });

  it("provides Russian labels and descriptions for every mode", () => {
    expect(SUBMISSION_CONTACT_OPTIONS.map((option) => option.mode)).toEqual([
      "optional",
      "hidden",
      "required",
    ]);
    expect(SUBMISSION_CONTACT_OPTIONS.map((option) => option.label)).toEqual([
      "Показывать поле, необязательно",
      "Скрыть поле",
      "Показывать поле, обязательно",
    ]);
    for (const option of SUBMISSION_CONTACT_OPTIONS) {
      expect(option.description.length).toBeGreaterThan(0);
    }
  });
});

describe("parseSubmissionContactMode", () => {
  it("accepts each valid mode", () => {
    for (const mode of SUBMISSION_CONTACT_MODES) {
      expect(parseSubmissionContactMode(mode)).toBe(mode);
    }
  });

  it("defaults to optional for missing, null, or malformed values", () => {
    for (const value of [undefined, null, "public", "", 1, {}, [], true]) {
      expect(parseSubmissionContactMode(value)).toBe("optional");
    }
  });
});
