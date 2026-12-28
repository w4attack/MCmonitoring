import { handleGetServer, preflightResponse } from "@/lib/api-v1";

export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ slug: string }>;
}

export async function GET(request: Request, context: RouteContext): Promise<Response> {
  const { slug } = await context.params;
  return handleGetServer(slug, request);
}

export async function OPTIONS(): Promise<Response> {
  return preflightResponse();
}
