import { describe, expect, it } from "vitest";
import { buildSecurityHeaders } from "@/lib/security/headers";
import { safeEqualString } from "@/lib/security/secrets";
import nextConfig from "../../../next.config";

function headerMap(headers: Array<{ key: string; value: string }>): Map<string, string> {
  return new Map(headers.map((header) => [header.key.toLowerCase(), header.value]));
}

describe("safeEqualString", () => {
  it("accepts identical strings and rejects different values or lengths", () => {
    expect(safeEqualString("Bearer test-secret", "Bearer test-secret")).toBe(true);
    expect(safeEqualString("Bearer test-secret", "Bearer wrong")).toBe(false);
    expect(safeEqualString("Bearer test-secret", "Bearer test-secret-extra")).toBe(false);
    expect(safeEqualString("", "x")).toBe(false);
  });
});

describe("buildSecurityHeaders", () => {
  it("sets baseline headers and a strict production CSP", () => {
    const headers = headerMap(buildSecurityHeaders(true));
    expect(headers.get("x-content-type-options")).toBe("nosniff");
    expect(headers.get("x-frame-options")).toBe("DENY");
    expect(headers.get("referrer-policy")).toBe("strict-origin-when-cross-origin");
    expect(headers.get("permissions-policy")).toContain("camera=()");
    expect(headers.get("permissions-policy")).toContain("microphone=()");
    expect(headers.get("permissions-policy")).toContain("geolocation=()");

    const csp = headers.get("content-security-policy") ?? "";
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("base-uri 'self'");
    expect(csp).toContain("form-action 'self'");
    expect(csp).not.toContain("unsafe-eval");
  });

  it("allows Next dev tooling only in non-production mode", () => {
    const csp = headerMap(buildSecurityHeaders(false)).get("content-security-policy") ?? "";
    expect(csp).toContain("'unsafe-eval'");
    expect(csp).toContain("ws:");
  });
});

describe("next.config security wiring", () => {
  it("disables X-Powered-By and applies security headers to every route", async () => {
    expect(nextConfig.poweredByHeader).toBe(false);
    expect(typeof nextConfig.headers).toBe("function");
    const entries = await nextConfig.headers!();
    const globalEntry = entries.find((entry) => entry.source === "/(.*)");
    expect(globalEntry).toBeTruthy();
    const headers = headerMap(globalEntry?.headers ?? []);
    expect(headers.get("content-security-policy")).toContain("frame-ancestors 'none'");
    expect(headers.get("x-content-type-options")).toBe("nosniff");
    expect(headers.get("x-frame-options")).toBe("DENY");
    expect(headers.get("referrer-policy")).toBe("strict-origin-when-cross-origin");
  });
});
