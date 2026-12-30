import type { PublicUser } from "@/lib/accounts/types";
import type { SubmissionContactMode } from "@/lib/settings/submission-contact";

export type ResolvedSubmissionContactMode = "required" | "optional" | "hidden";

export async function resolveSubmissionContactMode(
  user: PublicUser | null,
  loadMode: () => Promise<SubmissionContactMode>,
): Promise<ResolvedSubmissionContactMode> {
  if (!user) return "required";
  try {
    return await loadMode();
  } catch (error) {
    console.error(
      "Failed to load submission contact mode:",
      error instanceof Error ? error.message : error,
    );
    throw error;
  }
}
