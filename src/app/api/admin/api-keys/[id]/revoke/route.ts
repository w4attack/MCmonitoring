import { getAdminApiAuth } from "@/lib/auth/guard";
import { handleRevokeApiKey } from "@/lib/admin-api-keys";

export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(_request: Request, context: RouteContext): Promise<Response> {
  const { id } = await context.params;
  return handleRevokeApiKey(id, { authorize: getAdminApiAuth });
}
