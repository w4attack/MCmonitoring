import { handleVote } from "@/lib/voting";

export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<Response> {
  return handleVote(request);
}
