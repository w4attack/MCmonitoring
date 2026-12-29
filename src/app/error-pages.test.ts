import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/link", async () => {
  const { createElement: h } = await import("react");
  return {
    default: (props: {
      href: string;
      children?: ReactNode;
      className?: string;
      [key: string]: unknown;
    }) => {
      const { href, children, ...rest } = props;
      delete rest.prefetch;
      return h("a", { href, ...rest }, children);
    },
  };
});

import ErrorPage from "@/app/error";
import NotFound from "@/app/not-found";

describe("custom Russian error pages", () => {
  it("renders the 404 page with an explanation and catalog link", () => {
    const html = renderToStaticMarkup(createElement(NotFound));

    expect(html).toContain("404");
    expect(html).toContain("Страница не найдена");
    expect(html).toContain("Вернуться в каталог");
    expect(html).toContain('href="/"');
    expect(html).not.toContain("<main");
  });

  it("renders the 500 page with retry and catalog actions", () => {
    const html = renderToStaticMarkup(
      createElement(ErrorPage, { error: new Error("boom"), reset: () => {} }),
    );

    expect(html).toContain("Что-то пошло не так");
    expect(html).toContain("Попробовать снова");
    expect(html).toContain("Не удалось загрузить страницу");
    expect(html).toContain("Вернуться в каталог");
    expect(html).toContain('href="/"');
    expect(html).not.toContain("<main");
  });
});
