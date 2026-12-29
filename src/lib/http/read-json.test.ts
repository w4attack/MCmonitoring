import { describe, expect, it, vi } from "vitest";
import { MAX_JSON_BODY_BYTES, readJsonBody, readJsonErrorResponse } from "@/lib/http/read-json";

function jsonRequest(body: string, headers?: HeadersInit): Request {
  return new Request("http://localhost/api/test", {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body,
  });
}

describe("readJsonBody", () => {
  it("parses valid JSON at or under the size limit", async () => {
    const payload = { name: "test", nested: [1, 2, 3] };
    const result = await readJsonBody(jsonRequest(JSON.stringify(payload)));
    expect(result).toEqual({ ok: true, value: payload });
  });

  it("rejects malformed or empty JSON bodies", async () => {
    expect(await readJsonBody(jsonRequest("{bad"))).toEqual({ ok: false, reason: "invalid" });
    expect(
      await readJsonBody(new Request("http://localhost/api/test", { method: "POST" })),
    ).toEqual({ ok: false, reason: "invalid" });
  });

  it("rejects bodies larger than the byte limit even when Content-Length is absent", async () => {
    const result = await readJsonBody(jsonRequest(JSON.stringify({ value: "x".repeat(200) })), 64);
    expect(result).toEqual({ ok: false, reason: "too_large" });
  });

  it("rejects oversized Content-Length before reading the stream", async () => {
    const request = jsonRequest("{}", { "content-length": String(MAX_JSON_BODY_BYTES + 1) });
    const getReader = vi.spyOn(request.body!, "getReader");
    expect(await readJsonBody(request)).toEqual({ ok: false, reason: "too_large" });
    expect(getReader).not.toHaveBeenCalled();
  });

  it("uses a 64 KiB default limit", () => {
    expect(MAX_JSON_BODY_BYTES).toBe(64 * 1024);
  });
});

describe("readJsonErrorResponse", () => {
  it("returns Russian 400 and 413 JSON errors", async () => {
    const invalid = readJsonErrorResponse("invalid");
    expect(invalid.status).toBe(400);
    expect(await invalid.json()).toEqual({ error: "Некорректный запрос" });

    const tooLarge = readJsonErrorResponse("too_large");
    expect(tooLarge.status).toBe(413);
    expect(await tooLarge.json()).toEqual({ error: "Слишком большой запрос" });
  });
});
