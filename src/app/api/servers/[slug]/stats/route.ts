import { handleServerStats } from "@/lib/stats/server-stats-api";

export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ slug: string }>;
};

export async function GET(request: Request, context: RouteContext): Promise<Response> {
  const { slug } = await context.params;
  return handleServerStats(slug, request);
}
