import { getAdminApiAuth } from "@/lib/auth/guard";
import { handleSetFlags } from "@/lib/admin-servers";

export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function PATCH(request: Request, context: RouteContext): Promise<Response> {
  const { id } = await context.params;
  return handleSetFlags(id, request, { authorize: getAdminApiAuth });
}
