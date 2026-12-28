import { getAdminApiAuth } from "@/lib/auth/guard";
import { handleUpdateDisplaySettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

export async function PUT(request: Request): Promise<Response> {
  return handleUpdateDisplaySettings(request, { authorize: getAdminApiAuth });
}
