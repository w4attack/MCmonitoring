import { handleRegister } from "@/lib/accounts";
import { getClientIp } from "@/lib/http/client-ip";

export async function POST(request: Request): Promise<Response> {
  return handleRegister(request, { getClientIp });
}
