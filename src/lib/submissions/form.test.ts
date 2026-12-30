import { describe, expect, it } from "vitest";
import {
  INITIAL_ADD_SERVER_FORM,
  SUBMISSION_FALLBACK_ERROR,
  buildSubmissionPayload,
  parseSubmissionResponseError,
  toggleTag,
} from "@/lib/submissions/form";

describe("submission form helpers", () => {
  it("starts with Java and empty fields", () => {
    expect(INITIAL_ADD_SERVER_FORM).toEqual({
      name: "",
      edition: "java",
      ip: "",
      port: "",
      description: "",
      tags: [],
      contactEmail: "",
      websiteUrl: "",
      discordUrl: "",
    });
  });

  it("toggles tags immutably", () => {
    const original = ["Выживание"];
    const added = toggleTag(original, "PvP");
    expect(added).toEqual(["Выживание", "PvP"]);
    expect(original).toEqual(["Выживание"]);
    expect(toggleTag(added, "Выживание")).toEqual(["PvP"]);
  });

  it("builds an independent payload copy", () => {
    const values = { ...INITIAL_ADD_SERVER_FORM, name: "Мир", tags: ["PvP"] };
    const payload = buildSubmissionPayload(values);
    expect(payload).toEqual(values);
    expect(payload.tags).not.toBe(values.tags);
  });

  it("omits contactEmail from the payload only in hidden mode", () => {
    const values = { ...INITIAL_ADD_SERVER_FORM, contactEmail: "owner@example.com" };

    expect(buildSubmissionPayload(values, "required")).toHaveProperty(
      "contactEmail",
      "owner@example.com",
    );
    expect(buildSubmissionPayload(values, "optional")).toHaveProperty(
      "contactEmail",
      "owner@example.com",
    );

    const hidden = buildSubmissionPayload(values, "hidden");
    expect("contactEmail" in hidden).toBe(false);
    expect(Object.keys(hidden).sort()).toEqual(
      Object.keys(values)
        .filter((key) => key !== "contactEmail")
        .sort(),
    );
  });

  it("keeps all entered values intact when the server returns field errors", () => {
    const values = {
      ...INITIAL_ADD_SERVER_FORM,
      name: "A",
      edition: "bedrock" as const,
      ip: "http://mc.example.com",
      port: "70000",
      description: "short",
      tags: ["PvP"],
      contactEmail: "not-an-email",
      websiteUrl: "ftp://example.com",
      discordUrl: "javascript:alert(1)",
    };

    const payload = buildSubmissionPayload(values);
    const error = parseSubmissionResponseError({
      error: "Проверьте правильность заполнения формы",
      errors: {
        name: "Название: минимум 2 символа",
        ip: "Некорректный IP или домен",
        port: "Порт должен быть от 1 до 65535",
      },
    });

    expect(Object.keys(error.fieldErrors).sort()).toEqual(["ip", "name", "port"]);
    expect(payload).toEqual(values);
    expect(values).toEqual({
      name: "A",
      edition: "bedrock",
      ip: "http://mc.example.com",
      port: "70000",
      description: "short",
      tags: ["PvP"],
      contactEmail: "not-an-email",
      websiteUrl: "ftp://example.com",
      discordUrl: "javascript:alert(1)",
    });
  });

  it("maps field errors without a general error banner", () => {
    expect(
      parseSubmissionResponseError({
        error: "Проверьте правильность заполнения формы",
        errors: { name: "Название: минимум 2 символа", ip: "Некорректный IP или домен" },
      }),
    ).toEqual({
      fieldErrors: {
        name: "Название: минимум 2 символа",
        ip: "Некорректный IP или домен",
      },
      formError: null,
    });
  });

  it("shows a general error for duplicate, rate limit and malformed responses", () => {
    expect(
      parseSubmissionResponseError({
        error: "Сервер с таким IP и портом уже добавлен.",
        code: "duplicate_server",
      }),
    ).toEqual({
      fieldErrors: {},
      formError: "Сервер с таким IP и портом уже добавлен.",
    });
    expect(
      parseSubmissionResponseError({
        error: "Слишком много заявок. Попробуйте позже.",
        code: "rate_limited",
      }),
    ).toEqual({
      fieldErrors: {},
      formError: "Слишком много заявок. Попробуйте позже.",
    });
    expect(parseSubmissionResponseError(null)).toEqual({
      fieldErrors: {},
      formError: SUBMISSION_FALLBACK_ERROR,
    });
    expect(
      parseSubmissionResponseError({ error: "Ошибка", errors: { name: 123, ip: "" } }),
    ).toEqual({
      fieldErrors: {},
      formError: "Ошибка",
    });
  });
});
