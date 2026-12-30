import { describe, expect, it } from "vitest";
import { handleSubmission } from "@/lib/submissions";
import { createMemoryRateLimiter } from "@/lib/rate-limit/limiter";

const VALID_INPUT = {
  name: "Test Server",
  ip: "mc.example.com",
  port: 25565,
  edition: "java",
  description: "A valid description for the test server",
  tags: ["Выживание"],
  contactEmail: "owner@example.com",
};

describe("submission request size guard", () => {
  it("returns 413 for oversized JSON without touching the repository", async () => {
    const createRepository = () => {
      throw new Error("repository must not be called for oversized bodies");
    };
    const request = new Request("http://localhost/api/submissions", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": "203.0.113.77",
      },
      body: JSON.stringify({ ...VALID_INPUT, description: "x".repeat(70_000) }),
    });

    const response = await handleSubmission(request, {
      createRepository,
      rateLimiter: createMemoryRateLimiter({ limit: 3, windowMs: 60_000 }),
      getRequestUser: async () => {
        throw new Error("auth must not be called for oversized bodies");
      },
    });

    expect(response.status).toBe(413);
    expect(await response.json()).toEqual({ error: "Слишком большой запрос" });
  });
});
