import { handleListServers, preflightResponse } from "@/lib/api-v1";

export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<Response> {
  return handleListServers(request);
}

export async function OPTIONS(): Promise<Response> {
  return preflightResponse();
}
