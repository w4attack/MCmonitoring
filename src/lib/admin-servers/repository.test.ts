import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminServersRepository } from "@/lib/admin-servers/repository";
import type { AdminServerDetail } from "@/lib/admin-servers/types";

const ID = "11111111-1111-4111-8111-111111111111";

const UPDATE = {
  data: {
    name: "Тестовый сервер",
    ip: "mc.example.com",
    port: 25565,
    edition: "java" as const,
    description: "Уютный сервер для игры с друзьями.",
    tags: ["Выживание"],
    contactEmail: "owner@example.com",
  },
  featured: true,
  verified: false,
};

const LIST_ROW = {
  id: ID,
  slug: "testovyy-server",
  name: "Тестовый сервер",
  ip: "mc.example.com",
  port: 25565,
  edition: "java",
  status: "pending",
  reject_reason: null,
  verified: false,
  featured: true,
  contact_email: "owner@example.com",
  submitted_username: "Alice",
  created_at: "2026-12-28T10:00:00.000Z",
  updated_at: "2026-12-28T10:05:00.000Z",
};

const DETAIL_ROW = {
  ...LIST_ROW,
  description: "Уютный сервер для игры с друзьями.",
  tags: ["Выживание"],
  website_url: "https://example.com",
  discord_url: null,
};

function builderWithResult(result: unknown) {
  const builder: Record<string, ReturnType<typeof vi.fn>> = {};
  for (const method of ["select", "eq", "order", "update", "delete"]) {
    builder[method] = vi.fn(() => builder);
  }
  builder.range = vi.fn(async () => result);
  builder.maybeSingle = vi.fn(async () => result);
  return builder;
}

describe("createAdminServersRepository list and counts", () => {
  it("lists all statuses with pagination range and maps rows", async () => {
    const builder = builderWithResult({ data: [LIST_ROW], error: null, count: 42 });
    const client = { from: vi.fn(() => builder) } as unknown as SupabaseClient;
    const repository = createAdminServersRepository(client);

    const result = await repository.list({ status: "all", page: 2, pageSize: 20 });

    expect(client.from).toHaveBeenCalledWith("servers");
    expect(builder.eq).not.toHaveBeenCalled();
    expect(builder.order).toHaveBeenNthCalledWith(1, "created_at", { ascending: false });
    expect(builder.order).toHaveBeenNthCalledWith(2, "id", { ascending: true });
    expect(builder.range).toHaveBeenCalledWith(20, 39);
    expect(result.total).toBe(42);
    expect(result.items).toEqual([
      {
        id: ID,
        slug: "testovyy-server",
        name: "Тестовый сервер",
        ip: "mc.example.com",
        port: 25565,
        edition: "java",
        status: "pending",
        rejectReason: null,
        verified: false,
        featured: true,
        contactEmail: "owner@example.com",
        submitterUsername: "Alice",
        createdAt: "2026-12-28T10:00:00.000Z",
        updatedAt: "2026-12-28T10:05:00.000Z",
      },
    ]);
  });

  it("maps guest submissions with no submitter and no email", async () => {
    const builder = builderWithResult({
      data: [
        {
          ...LIST_ROW,
          contact_email: null,
          submitted_username: null,
        },
      ],
      error: null,
      count: 1,
    });
    const client = { from: vi.fn(() => builder) } as unknown as SupabaseClient;
    const repository = createAdminServersRepository(client);

    const result = await repository.list({ status: "all", page: 1, pageSize: 20 });

    expect(result.items[0]?.contactEmail).toBeNull();
    expect(result.items[0]?.submitterUsername).toBeNull();
  });

  it("filters by status and returns an empty list when count is missing", async () => {
    const builder = builderWithResult({ data: [], error: null, count: null });
    const client = { from: vi.fn(() => builder) } as unknown as SupabaseClient;
    const repository = createAdminServersRepository(client);

    const result = await repository.list({ status: "rejected", page: 1, pageSize: 20 });

    expect(builder.eq).toHaveBeenCalledWith("status", "rejected");
    expect(builder.range).toHaveBeenCalledWith(0, 19);
    expect(result).toEqual({ items: [], total: 0 });
  });

  it("throws with context when listing fails", async () => {
    const builder = builderWithResult({ data: null, error: { message: "db down" }, count: null });
    const client = { from: vi.fn(() => builder) } as unknown as SupabaseClient;
    const repository = createAdminServersRepository(client);

    await expect(
      repository.list({ status: "all", page: 1, pageSize: 20 }),
    ).rejects.toThrow("listAdminServers: db down");
  });

  it("returns counts for every status plus the total", async () => {
    const counts = { pending: 2, approved: 3, rejected: 1 } as Record<string, number>;
    const eq = vi.fn(async function (this: unknown, column: string, value: string) {
      expect(column).toBe("status");
      return { count: counts[value], error: null };
    });
    const builder = {
      select: vi.fn(() => builder),
      eq,
    };
    const client = { from: vi.fn(() => builder) } as unknown as SupabaseClient;
    const repository = createAdminServersRepository(client);

    await expect(repository.getCounts()).resolves.toEqual({
      all: 6,
      pending: 2,
      approved: 3,
      rejected: 1,
    });
    expect(client.from).toHaveBeenCalledTimes(3);
    expect(builder.select).toHaveBeenNthCalledWith(1, "id", { count: "exact", head: true });
  });

  it("throws when a count query fails", async () => {
    const builder = {
      select: vi.fn(() => builder),
      eq: vi
        .fn()
        .mockResolvedValueOnce({ count: 1, error: null })
        .mockResolvedValueOnce({ count: null, error: { message: "count failed" } })
        .mockResolvedValueOnce({ count: 0, error: null }),
    };
    const client = { from: vi.fn(() => builder) } as unknown as SupabaseClient;
    const repository = createAdminServersRepository(client);

    await expect(repository.getCounts()).rejects.toThrow("getAdminServerCounts approved: count failed");
  });
});

describe("createAdminServersRepository details", () => {
  it("loads a server detail by id", async () => {
    const builder = builderWithResult({ data: DETAIL_ROW, error: null });
    const client = { from: vi.fn(() => builder) } as unknown as SupabaseClient;
    const repository = createAdminServersRepository(client);

    const detail = await repository.getById(ID);
    expect(builder.select).toHaveBeenCalledWith(
      "id, slug, name, ip, port, edition, status, reject_reason, verified, featured, contact_email, submitted_username, created_at, updated_at, description, tags, website_url, discord_url",
    );
    expect(builder.eq).toHaveBeenCalledWith("id", ID);
    expect(detail).toEqual<AdminServerDetail>({
      id: ID,
      slug: "testovyy-server",
      name: "Тестовый сервер",
      ip: "mc.example.com",
      port: 25565,
      edition: "java",
      status: "pending",
      rejectReason: null,
      verified: false,
      featured: true,
      contactEmail: "owner@example.com",
      submitterUsername: "Alice",
      createdAt: "2026-12-28T10:00:00.000Z",
      updatedAt: "2026-12-28T10:05:00.000Z",
      description: "Уютный сервер для игры с друзьями.",
      tags: ["Выживание"],
      websiteUrl: "https://example.com",
      discordUrl: null,
    });
  });

  it("maps a nullable contact email and submitter username to null", async () => {
    const builder = builderWithResult({
      data: { ...DETAIL_ROW, contact_email: null, submitted_username: null },
      error: null,
    });
    const client = { from: vi.fn(() => builder) } as unknown as SupabaseClient;
    const repository = createAdminServersRepository(client);

    const detail = await repository.getById(ID);
    expect(detail?.contactEmail).toBeNull();
    expect(detail?.submitterUsername).toBeNull();
  });

  it("returns null when detail is missing and throws on database errors", async () => {
    const missingBuilder = builderWithResult({ data: null, error: null });
    const missingClient = { from: vi.fn(() => missingBuilder) } as unknown as SupabaseClient;
    await expect(createAdminServersRepository(missingClient).getById(ID)).resolves.toBeNull();

    const failingBuilder = builderWithResult({ data: null, error: { message: "boom" } });
    const failingClient = { from: vi.fn(() => failingBuilder) } as unknown as SupabaseClient;
    await expect(createAdminServersRepository(failingClient).getById(ID)).rejects.toThrow(
      "getAdminServer: boom",
    );
  });

  it("loads only the moderation status", async () => {
    const builder = builderWithResult({ data: { status: "approved" }, error: null });
    const client = { from: vi.fn(() => builder) } as unknown as SupabaseClient;
    const repository = createAdminServersRepository(client);

    await expect(repository.getStatus(ID)).resolves.toBe("approved");
    expect(builder.select).toHaveBeenCalledWith("status");
    expect(builder.eq).toHaveBeenCalledWith("id", ID);

    const missingBuilder = builderWithResult({ data: null, error: null });
    const missingClient = { from: vi.fn(() => missingBuilder) } as unknown as SupabaseClient;
    await expect(createAdminServersRepository(missingClient).getStatus(ID)).resolves.toBeNull();
  });
});

describe("createAdminServersRepository mutations", () => {
  it("updates editable fields and flags", async () => {
    const builder = builderWithResult({ data: { id: ID }, error: null });
    const client = { from: vi.fn(() => builder) } as unknown as SupabaseClient;
    const repository = createAdminServersRepository(client);

    await expect(repository.update(ID, UPDATE)).resolves.toBe("updated");
    expect(builder.update).toHaveBeenCalledWith({
      name: "Тестовый сервер",
      ip: "mc.example.com",
      port: 25565,
      edition: "java",
      description: "Уютный сервер для игры с друзьями.",
      tags: ["Выживание"],
      website_url: null,
      discord_url: null,
      contact_email: "owner@example.com",
      featured: true,
      verified: false,
    });
    expect(builder.eq).toHaveBeenCalledWith("id", ID);
    expect(builder.select).toHaveBeenCalledWith("id");
  });

  it("saves a null contact email", async () => {
    const builder = builderWithResult({ data: { id: ID }, error: null });
    const client = { from: vi.fn(() => builder) } as unknown as SupabaseClient;
    const repository = createAdminServersRepository(client);

    await expect(
      repository.update(ID, {
        ...UPDATE,
        data: { ...UPDATE.data, contactEmail: null },
      }),
    ).resolves.toBe("updated");
    expect(builder.update).toHaveBeenCalledWith(
      expect.objectContaining({ contact_email: null }),
    );
  });

  it("uses id-only last-write-wins updates and leaves updated_at to the database trigger", async () => {
    const builder = builderWithResult({ data: { id: ID }, error: null });
    const client = { from: vi.fn(() => builder) } as unknown as SupabaseClient;
    const repository = createAdminServersRepository(client);

    await expect(repository.update(ID, UPDATE)).resolves.toBe("updated");

    const payload = builder.update.mock.calls[0][0] as Record<string, unknown>;
    expect(payload).not.toHaveProperty("updated_at");
    expect(builder.eq).toHaveBeenCalledTimes(1);
    expect(builder.eq).toHaveBeenCalledWith("id", ID);
  });

  it("maps the IP/port unique violation on update to duplicate_ip_port", async () => {
    const builder = builderWithResult({
      data: null,
      error: {
        code: "23505",
        message: 'duplicate key value violates unique constraint "servers_ip_port_unique"',
        details: null,
      },
    });
    const client = { from: vi.fn(() => builder) } as unknown as SupabaseClient;
    const repository = createAdminServersRepository(client);

    await expect(repository.update(ID, UPDATE)).resolves.toBe("duplicate_ip_port");
  });

  it("returns not_found when updating a missing server and throws other errors", async () => {
    const missingBuilder = builderWithResult({ data: null, error: null });
    const missingClient = { from: vi.fn(() => missingBuilder) } as unknown as SupabaseClient;
    await expect(createAdminServersRepository(missingClient).update(ID, UPDATE)).resolves.toBe(
      "not_found",
    );

    const failingBuilder = builderWithResult({
      data: null,
      error: { code: "42501", message: "permission denied", details: null },
    });
    const failingClient = { from: vi.fn(() => failingBuilder) } as unknown as SupabaseClient;
    await expect(createAdminServersRepository(failingClient).update(ID, UPDATE)).rejects.toThrow(
      "updateAdminServer: permission denied",
    );
  });

  it("updates flags, approves and rejects with the right columns", async () => {
    const flagsBuilder = builderWithResult({ data: { id: ID }, error: null });
    const flagsClient = { from: vi.fn(() => flagsBuilder) } as unknown as SupabaseClient;
    await expect(
      createAdminServersRepository(flagsClient).setFlags(ID, { featured: true, verified: true }),
    ).resolves.toBe("updated");
    expect(flagsBuilder.update).toHaveBeenCalledWith({ featured: true, verified: true });

    const approveBuilder = builderWithResult({ data: { id: ID }, error: null });
    const approveClient = { from: vi.fn(() => approveBuilder) } as unknown as SupabaseClient;
    await expect(createAdminServersRepository(approveClient).approve(ID)).resolves.toBe("updated");
    expect(approveBuilder.update).toHaveBeenCalledWith({
      status: "approved",
      reject_reason: null,
    });

    const rejectBuilder = builderWithResult({ data: { id: ID }, error: null });
    const rejectClient = { from: vi.fn(() => rejectBuilder) } as unknown as SupabaseClient;
    await expect(
      createAdminServersRepository(rejectClient).reject(ID, "Нарушение правил"),
    ).resolves.toBe("updated");
    expect(rejectBuilder.update).toHaveBeenCalledWith({
      status: "rejected",
      reject_reason: "Нарушение правил",
    });
  });

  it("returns not_found for missing moderation rows and throws on errors", async () => {
    const missingBuilder = builderWithResult({ data: null, error: null });
    const missingClient = { from: vi.fn(() => missingBuilder) } as unknown as SupabaseClient;
    const repository = createAdminServersRepository(missingClient);
    await expect(repository.setFlags(ID, { featured: false, verified: false })).resolves.toBe(
      "not_found",
    );
    await expect(repository.approve(ID)).resolves.toBe("not_found");
    await expect(repository.reject(ID, "reason")).resolves.toBe("not_found");

    const failingBuilder = builderWithResult({
      data: null,
      error: { message: "moderation failed" },
    });
    const failingClient = { from: vi.fn(() => failingBuilder) } as unknown as SupabaseClient;
    const failingRepository = createAdminServersRepository(failingClient);
    await expect(failingRepository.approve(ID)).rejects.toThrow("approveAdminServer: moderation failed");
    await expect(failingRepository.reject(ID, "reason")).rejects.toThrow(
      "rejectAdminServer: moderation failed",
    );
    await expect(
      failingRepository.setFlags(ID, { featured: true, verified: true }),
    ).rejects.toThrow("setAdminServerFlags: moderation failed");
  });

  it("deletes only the server row, relying on database cascade for history", async () => {
    const builder = builderWithResult({ data: { id: ID }, error: null });
    const client = { from: vi.fn(() => builder) } as unknown as SupabaseClient;
    const repository = createAdminServersRepository(client);

    await expect(repository.remove(ID)).resolves.toBe("deleted");
    expect(client.from).toHaveBeenCalledWith("servers");
    expect(builder.delete).toHaveBeenCalled();
    expect(builder.eq).toHaveBeenCalledWith("id", ID);

    const missingBuilder = builderWithResult({ data: null, error: null });
    const missingClient = { from: vi.fn(() => missingBuilder) } as unknown as SupabaseClient;
    await expect(createAdminServersRepository(missingClient).remove(ID)).resolves.toBe(
      "not_found",
    );

    const failingBuilder = builderWithResult({
      data: null,
      error: { message: "delete failed" },
    });
    const failingClient = { from: vi.fn(() => failingBuilder) } as unknown as SupabaseClient;
    await expect(createAdminServersRepository(failingClient).remove(ID)).rejects.toThrow(
      "deleteAdminServer: delete failed",
    );
  });
});
