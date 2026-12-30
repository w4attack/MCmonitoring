import { getAdminApiAuth } from "@/lib/auth/guard";
import { handleUpdateSubmissionContactSetting } from "@/lib/settings";

export const dynamic = "force-dynamic";

export async function PUT(request: Request): Promise<Response> {
  return handleUpdateSubmissionContactSetting(request, { authorize: getAdminApiAuth });
}
