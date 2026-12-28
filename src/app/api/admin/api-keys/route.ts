import { getAdminApiAuth } from "@/lib/auth/guard";
import { handleCreateApiKey } from "@/lib/admin-api-keys";

export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<Response> {
  return handleCreateApiKey(request, { authorize: getAdminApiAuth });
}
