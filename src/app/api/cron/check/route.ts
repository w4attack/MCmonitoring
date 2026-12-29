import { handleCronCheck } from "@/lib/monitoring/cron";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(request: Request): Promise<Response> {
  return handleCronCheck(request);
}
