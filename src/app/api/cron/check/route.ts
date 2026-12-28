import { handleCronCheck } from "@/lib/monitoring/cron";

export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<Response> {
  return handleCronCheck(request);
}
