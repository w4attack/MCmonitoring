import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createSupabaseSubmissionRepository } from "@/lib/submissions/repository";
import type { NormalizedServerInput } from "@/lib/validation/server-schema";

const INPUT: NormalizedServerInput = {
  name: "Тестовый сервер",
  ip: "mc.example.com",
  port: 25565,
  edition: "java",
  description: "Уютный сервер для игры с друзьями.",
  tags: ["Выживание"],
  contactEmail: "owner@example.com",
};

describe("createSupabaseSubmissionRepository", () => {
  it("inserts a pending server with normalized columns", async () => {
    let inserted: Record<string, unknown> | null = null;
    const client = {
      from: () => ({
        insert: async (row: Record<string, unknown>) => {
          inserted = row;
          return { error: null };
        },
      }),
    } as unknown as SupabaseClient;
    const repository = createSupabaseSubmissionRepository(client);

    await expect(repository.insertPending(INPUT, "testovyy-server", null)).resolves.toEqual({
      outcome: "created",
    });
    expect(inserted).toEqual({
      slug: "testovyy-server",
      name: "Тестовый сервер",
      ip: "mc.example.com",
      port: 25565,
      edition: "java",
      description: "Уютный сервер для игры с друзьями.",
      tags: ["Выживание"],
      website_url: null,
      discord_url: null,
      contact_email: "owner@example.com",
      submitted_by: null,
      submitted_username: null,
      status: "pending",
    });
  });

  it("stores attribution and a nullable contact email for logged-in submitter", async () => {
    let inserted: Record<string, unknown> | null = null;
    const client = {
      from: () => ({
        insert: async (row: Record<string, unknown>) => {
          inserted = row;
          return { error: null };
        },
      }),
    } as unknown as SupabaseClient;
    const repository = createSupabaseSubmissionRepository(client);

    await expect(
      repository.insertPending(
        { ...INPUT, contactEmail: null },
        "testovyy-server",
        { id: "user-1", username: "Owner" },
      ),
    ).resolves.toEqual({ outcome: "created" });
    expect(inserted).toMatchObject({
      contact_email: null,
      submitted_by: "user-1",
      submitted_username: "Owner",
    });
  });

  it("maps the IP/port unique violation to duplicate_ip_port", async () => {
    const client = {
      from: () => ({
        insert: async () => ({
          error: {
            code: "23505",
            message: 'duplicate key value violates unique constraint "servers_ip_port_unique"',
            details: null,
          },
        }),
      }),
    } as unknown as SupabaseClient;
    const repository = createSupabaseSubmissionRepository(client);

    await expect(repository.insertPending(INPUT, "testovyy-server", null)).resolves.toEqual({
      outcome: "duplicate_ip_port",
    });
  });

  it("maps the slug unique violation to duplicate_slug", async () => {
    const client = {
      from: () => ({
        insert: async () => ({
          error: {
            code: "23505",
            message: 'duplicate key value violates unique constraint "servers_slug_key"',
            details: null,
          },
        }),
      }),
    } as unknown as SupabaseClient;
    const repository = createSupabaseSubmissionRepository(client);

    await expect(repository.insertPending(INPUT, "testovyy-server", null)).resolves.toEqual({
      outcome: "duplicate_slug",
    });
  });

  it("rethrows other insert errors with context", async () => {
    const client = {
      from: () => ({
        insert: async () => ({
          error: { code: "42501", message: "permission denied", details: null },
        }),
      }),
    } as unknown as SupabaseClient;
    const repository = createSupabaseSubmissionRepository(client);

    await expect(repository.insertPending(INPUT, "testovyy-server", null)).rejects.toThrow(
      "insertPending: permission denied",
    );
  });

  it("checks duplicates by IP and port, and slug existence", async () => {
    const maybeSingle = vi
      .fn()
      .mockResolvedValueOnce({ data: { id: "server-1" }, error: null })
      .mockResolvedValueOnce({ data: null, error: null });
    const builder = {
      select: vi.fn(),
      eq: vi.fn(),
      maybeSingle,
    };
    builder.select.mockReturnValue(builder);
    builder.eq.mockReturnValue(builder);
    const client = { from: vi.fn(() => builder) } as unknown as SupabaseClient;
    const repository = createSupabaseSubmissionRepository(client);

    await expect(repository.findByIpPort("mc.example.com", 25565)).resolves.toBe(true);
    await expect(repository.slugExists("testovyy-server")).resolves.toBe(false);
    expect(client.from).toHaveBeenNthCalledWith(1, "servers");
    expect(client.from).toHaveBeenNthCalledWith(2, "servers");
  });

  it("throws when duplicate lookup fails", async () => {
    const builder = {
      select: vi.fn(() => builder),
      eq: vi.fn(() => builder),
      maybeSingle: vi.fn().mockResolvedValue({ data: null, error: { message: "db down" } }),
    };
    const client = { from: () => builder } as unknown as SupabaseClient;
    const repository = createSupabaseSubmissionRepository(client);

    await expect(repository.findByIpPort("mc.example.com", 25565)).rejects.toThrow(
      "findByIpPort: db down",
    );
    await expect(repository.slugExists("testovyy-server")).rejects.toThrow(
      "slugExists: db down",
    );
  });
});
