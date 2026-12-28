import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const SRC_ROOT = resolve(process.cwd(), "src");

const palette: Record<string, string> = {
  background: "#0B1020",
  surface: "#121A2E",
  border: "#22304A",
  primary: "#22C55E",
  secondary: "#38BDF8",
  foreground: "#E6EDF7",
  muted: "#94A3B8",
  offline: "#EF4444",
  warning: "#F59E0B",
  gold: "#FACC15",
};

function collectTsx(dir: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) files.push(...collectTsx(full));
    else if (full.endsWith(".tsx")) files.push(full);
  }
  return files;
}

describe("design tokens", () => {
  it("declares all FR-11 palette colors as Tailwind theme tokens", () => {
    const css = readFileSync(resolve(SRC_ROOT, "app/globals.css"), "utf8").toLowerCase();
    for (const [name, hex] of Object.entries(palette)) {
      expect(css).toContain(`--color-${name}: ${hex.toLowerCase()}`);
    }
  });

  it("does not hardcode palette colors in TSX components and pages", () => {
    const files = collectTsx(SRC_ROOT);
    expect(files.length).toBeGreaterThan(0);
    const arbitraryColor = /(?:bg|text|border|ring|fill|stroke|from|to|via|outline|decoration|accent|caret)-\[#[0-9a-f]{3,8}\]/i;
    const inlineStyleColor = /style=\{\{[^}]*#[0-9a-f]{3,8}/i;
    for (const file of files) {
      const content = readFileSync(file, "utf8");
      expect(content, file).not.toMatch(arbitraryColor);
      expect(content, file).not.toMatch(inlineStyleColor);
    }
  });
});
