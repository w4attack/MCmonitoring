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
  } catch {
    return "optional";
  }
}
