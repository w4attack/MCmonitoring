import { getRequestUser, handleChangePassword } from "@/lib/accounts";
import { getClientIp } from "@/lib/http/client-ip";

export async function POST(request: Request): Promise<Response> {
  return handleChangePassword(request, {
    authenticate: getRequestUser,
    getClientIp,
  });
}
