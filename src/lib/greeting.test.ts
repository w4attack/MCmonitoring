import { describe, expect, it } from "vitest";
import { greeting } from "@/lib/greeting";

describe("greeting", () => {
  it("returns the project name", () => {
    expect(greeting()).toBe("MCmonitoring");
  });
});
