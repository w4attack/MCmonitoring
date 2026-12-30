import { describe, expect, it, vi } from "vitest";
import type { PublicUser } from "@/lib/accounts";
import type { SubmissionContactMode } from "@/lib/settings/submission-contact";
import { resolveSubmissionContactMode } from "@/lib/submissions/contact-policy";

const USER: PublicUser = { id: "user-1", username: "Owner" };

describe("resolveSubmissionContactMode", () => {
  it("forces required for guests without loading the setting", async () => {
    const load = vi.fn(async (): Promise<SubmissionContactMode> => "hidden");
    await expect(resolveSubmissionContactMode(null, load)).resolves.toBe("required");
    expect(load).not.toHaveBeenCalled();
  });

  it("returns the loaded mode for logged-in users", async () => {
    for (const mode of ["optional", "hidden", "required"] as const) {
      const load = vi.fn(async (): Promise<SubmissionContactMode> => mode);
      await expect(resolveSubmissionContactMode(USER, load)).resolves.toBe(mode);
      expect(load).toHaveBeenCalledTimes(1);
    }
  });

  it("logs and propagates when loading fails for a logged-in user", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const load = vi.fn(async (): Promise<SubmissionContactMode> => {
      throw new Error("db down");
    });
    await expect(resolveSubmissionContactMode(USER, load)).rejects.toThrow("db down");
    expect(consoleError).toHaveBeenCalled();
    consoleError.mockRestore();
  });
});
