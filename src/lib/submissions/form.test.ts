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
