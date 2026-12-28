import { getAdminApiAuth } from "@/lib/auth/guard";
import { handleModerateServer } from "@/lib/admin-servers";

export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function POST(request: Request, context: RouteContext): Promise<Response> {
  const { id } = await context.params;
  return handleModerateServer(id, request, { authorize: getAdminApiAuth });
}
