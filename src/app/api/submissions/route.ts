import { handleSubmission } from "@/lib/submissions";

export async function POST(request: Request): Promise<Response> {
  return handleSubmission(request);
}
