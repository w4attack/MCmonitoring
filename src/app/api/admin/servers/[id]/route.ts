import { getAdminApiAuth } from "@/lib/auth/guard";
import { handleDeleteServer, handleUpdateServer } from "@/lib/admin-servers";

export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function PATCH(request: Request, context: RouteContext): Promise<Response> {
  const { id } = await context.params;
  return handleUpdateServer(id, request, { authorize: getAdminApiAuth });
}

export async function DELETE(_request: Request, context: RouteContext): Promise<Response> {
  const { id } = await context.params;
  return handleDeleteServer(id, { authorize: getAdminApiAuth });
}
