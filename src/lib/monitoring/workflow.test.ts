import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

describe("check-servers GitHub Actions workflow", () => {
  const content = readFileSync(
    resolve(process.cwd(), ".github/workflows/check-servers.yml"),
    "utf8",
  );

  it("runs every 5 minutes and supports manual triggers", () => {
    expect(content).toMatch(/cron:\s*["']?\*\/5 \* \* \* \*["']?/);
    expect(content).toContain("workflow_dispatch");
  });

  it("calls the protected cron endpoint with CRON_SECRET", () => {
    expect(content).toContain("/api/cron/check");
    expect(content).toContain("Authorization: Bearer ${CRON_SECRET}");
    expect(content).toContain("secrets.CRON_SECRET");
    expect(content).toContain("secrets.SITE_URL");
  });
});
