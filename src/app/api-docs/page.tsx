import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { headers } from "next/headers";
import { Alert } from "@/components/ui/Alert";
import { Badge, type BadgeVariant } from "@/components/ui/Badge";
import { buttonClasses } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { buildApiDocs, resolveDocsSiteUrl } from "@/lib/api-docs/content";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "API для лаунчеров",
  description:
    "Документация публичного API MCmonitoring: список серверов и детальная статистика, авторизация по X-API-Key, лимиты, ошибки и примеры запросов.",
  alternates: {
    canonical: "/api-docs",
  },
};

const focusRing =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary";

const navItems = [
  { id: "quick-start", label: "Быстрый старт" },
  { id: "auth", label: "Авторизация" },
  { id: "endpoints", label: "Эндпоинты" },
  { id: "errors", label: "Ошибки" },
  { id: "limits", label: "Лимиты" },
  { id: "cors", label: "CORS" },
  { id: "monetization", label: "Цены и выплаты" },
];

function errorBadgeVariant(status: number): BadgeVariant {
  if (status === 401 || status === 500) return "offline";
  if (status === 400 || status === 429) return "warning";
  return "neutral";
}

function CodeBlock({ title, code }: { title: string; code: string }) {
  return (
    <div className="min-w-0 space-y-1.5">
      <p className="text-xs font-semibold text-muted">{title}</p>
      <pre
        tabIndex={0}
        aria-label={title}
        className="max-w-full overflow-x-auto rounded-xl border border-border border-l-2 border-l-secondary/50 bg-background p-3 font-mono text-xs leading-relaxed text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary sm:p-4 sm:text-sm"
      >
        <code>{code}</code>
      </pre>
    </div>
  );
}

function DocsSection({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-heading`} className="scroll-mt-6 space-y-4">
      <h2
        id={`${id}-heading`}
        className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl"
      >
        {title}
      </h2>
      {children}
    </section>
  );
}

function TableWrap({ children }: { children: ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-border">
      <table className="w-full min-w-[560px] text-left text-sm">{children}</table>
    </div>
  );
}

export default async function ApiDocsPage() {
  const requestHeaders = await headers();
  const siteUrl = resolveDocsSiteUrl({
    host: requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host"),
    proto: requestHeaders.get("x-forwarded-proto"),
  });
  const docs = buildApiDocs(siteUrl);

  const corsRows = [
    { label: "Разрешённый источник", value: docs.cors.origin },
    { label: "Методы", value: docs.cors.methods },
    { label: "Разрешённый заголовок", value: docs.cors.allowHeaders },
    { label: "Preflight OPTIONS", value: docs.cors.preflight },
    { label: "Кэширование", value: docs.cors.cacheControl },
  ];

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
      <header className="relative overflow-hidden rounded-3xl border border-border bg-surface p-5 sm:p-8">
        <div aria-hidden="true" className="blueprint-grid absolute inset-0 opacity-80" />
        <div className="relative space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="info">API v1</Badge>
            <span className="rounded-full border border-border bg-background/80 px-2.5 py-1 text-xs font-medium text-muted">
              JSON · только чтение
            </span>
          </div>
          <div className="max-w-3xl space-y-2">
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-4xl">
              API для лаунчеров и сайтов
            </h1>
            <p className="text-sm leading-relaxed text-muted sm:text-base">
              Публичный API MCmonitoring отдаёт данные о серверах из каталога в формате JSON.
              Ключ доступа создаётся в админ-панели; все запросы защищены заголовком{" "}
              <code className="rounded bg-background px-1.5 py-0.5 font-mono text-xs text-foreground sm:text-sm">
                {docs.authHeader}
              </code>
              .
            </p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Link
              href={docs.adminKeyPath}
              className={buttonClasses({ className: `w-full sm:w-auto ${focusRing}` })}
            >
              Получить API-ключ
            </Link>
            <a
              href="#quick-start"
              className={buttonClasses({
                variant: "secondary",
                className: `w-full sm:w-auto ${focusRing}`,
              })}
            >
              Быстрый старт
            </a>
          </div>
        </div>
      </header>

      <Alert
        id="monetization"
        variant="warning"
        title="Монетизация API"
        className="mt-6 scroll-mt-6"
      >
        {docs.monetizationNote}
      </Alert>

      <div className="mt-8 grid gap-6 lg:grid-cols-[220px_minmax(0,1fr)] lg:items-start">
        <nav aria-label="Содержание документации" className="lg:sticky lg:top-6">
          <Card className="space-y-3">
            <p className="text-xs font-semibold text-muted">Содержание</p>
            <ul className="flex flex-wrap gap-2 lg:flex-col lg:gap-1">
              {navItems.map((item) => (
                <li key={item.id}>
                  <a
                    href={`#${item.id}`}
                    className={`inline-flex min-h-10 items-center rounded-lg px-2.5 text-sm text-muted transition-colors hover:bg-background hover:text-foreground lg:min-h-9 lg:w-full ${focusRing}`}
                  >
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </Card>
        </nav>

        <div className="min-w-0 space-y-10">
          <DocsSection id="quick-start" title="Быстрый старт">
            <Card className="space-y-4">
              <dl className="grid gap-4 sm:grid-cols-2">
                <div className="min-w-0 space-y-1.5">
                  <dt className="text-xs font-semibold uppercase tracking-wide text-muted">
                    Базовый адрес
                  </dt>
                  <dd>
                    <code className="block break-all rounded-lg border border-border bg-background px-3 py-2 font-mono text-xs text-foreground sm:text-sm">
                      {docs.apiBaseUrl}
                    </code>
                  </dd>
                </div>
                <div className="min-w-0 space-y-1.5">
                  <dt className="text-xs font-semibold uppercase tracking-wide text-muted">
                    Заголовок авторизации
                  </dt>
                  <dd>
                    <code className="block break-all rounded-lg border border-border bg-background px-3 py-2 font-mono text-xs text-foreground sm:text-sm">
                      {docs.keyHeaderExample}
                    </code>
                  </dd>
                </div>
              </dl>
              <p className="text-sm leading-relaxed text-muted">
                В примерах ниже замените{" "}
                <code className="rounded bg-background px-1.5 py-0.5 font-mono text-xs text-foreground">
                  {docs.keyPlaceholder}
                </code>{" "}
                на свой ключ. Ответы возвращаются в JSON в кодировке UTF-8.
              </p>
            </Card>

            <CodeBlock title="Запрос списка серверов (curl)" code={docs.quickStartCurl} />
            <CodeBlock title="Пример на JavaScript (fetch)" code={docs.jsExample} />
          </DocsSection>

          <DocsSection id="auth" title="Авторизация и ключи">
            <Card className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="success">{docs.authHeader}</Badge>
                <span className="text-xs font-medium text-muted">обязательный заголовок</span>
              </div>
              <ul className="space-y-2 text-sm leading-relaxed text-muted">
                {docs.authNotes.map((note) => (
                  <li key={note} className="flex gap-2.5">
                    <span
                      aria-hidden="true"
                      className="mt-2 size-1.5 shrink-0 rounded-full bg-secondary"
                    />
                    <span>{note}</span>
                  </li>
                ))}
              </ul>
              <div className="space-y-2 border-t border-border pt-4">
                <p className="text-sm font-semibold text-foreground">Как получить ключ</p>
                <ol className="list-decimal space-y-1.5 pl-5 text-sm leading-relaxed text-muted marker:font-semibold marker:text-secondary">
                  {docs.keySteps.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ol>
                <Link
                  href={docs.adminKeyPath}
                  className={buttonClasses({
                    variant: "secondary",
                    size: "sm",
                    className: `mt-2 w-fit ${focusRing}`,
                  })}
                >
                  Открыть «API-ключи»
                </Link>
              </div>
            </Card>
          </DocsSection>

          <DocsSection id="endpoints" title="Эндпоинты">
            <p className="text-sm leading-relaxed text-muted">
              Оба эндпоинта требуют заголовок{" "}
              <code className="rounded bg-surface px-1.5 py-0.5 font-mono text-xs text-foreground sm:text-sm">
                {docs.authHeader}
              </code>{" "}
              и возвращают только одобренные серверы. Примеры ответов — образец структуры;
              реальные значения зависят от сервера.
            </p>

            <div className="space-y-5">
              {docs.endpoints.map((endpoint) => (
                <Card key={endpoint.id} className="space-y-5">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="info">{endpoint.method}</Badge>
                      <code className="break-all rounded-md bg-background px-2 py-1 font-mono text-xs text-foreground sm:text-sm">
                        {endpoint.path}
                      </code>
                    </div>
                    <h3 className="text-lg font-semibold text-foreground">{endpoint.title}</h3>
                    <p className="text-sm leading-relaxed text-muted">{endpoint.description}</p>
                  </div>

                  {endpoint.queryParams && (
                    <div className="space-y-2">
                      <h4 className="text-sm font-semibold text-foreground">Параметры запроса</h4>
                      <TableWrap>
                        <thead className="bg-background/60 text-xs uppercase tracking-wide text-muted">
                          <tr>
                            <th scope="col" className="px-3 py-2 font-medium">
                              Параметр
                            </th>
                            <th scope="col" className="px-3 py-2 font-medium">
                              Тип
                            </th>
                            <th scope="col" className="px-3 py-2 font-medium">
                              По умолчанию
                            </th>
                            <th scope="col" className="px-3 py-2 font-medium">
                              Описание
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                          {endpoint.queryParams.map((param) => (
                            <tr key={param.name} className="align-top">
                              <td className="px-3 py-2 font-mono text-xs text-foreground sm:text-sm">
                                {param.name}
                              </td>
                              <td className="px-3 py-2 text-muted">{param.type}</td>
                              <td className="px-3 py-2 font-mono text-xs text-muted sm:text-sm">
                                {param.defaultValue}
                              </td>
                              <td className="px-3 py-2 text-muted">{param.description}</td>
                            </tr>
                          ))}
                        </tbody>
                      </TableWrap>
                    </div>
                  )}

                  {endpoint.responseFields && (
                    <div className="space-y-2">
                      <h4 className="text-sm font-semibold text-foreground">
                        Поля объекта сервера
                      </h4>
                      <TableWrap>
                        <thead className="bg-background/60 text-xs uppercase tracking-wide text-muted">
                          <tr>
                            <th scope="col" className="px-3 py-2 font-medium">
                              Поле
                            </th>
                            <th scope="col" className="px-3 py-2 font-medium">
                              Тип
                            </th>
                            <th scope="col" className="px-3 py-2 font-medium">
                              Описание
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                          {endpoint.responseFields.map((field) => (
                            <tr key={field.name} className="align-top">
                              <td className="px-3 py-2 font-mono text-xs text-foreground sm:text-sm">
                                {field.name}
                              </td>
                              <td className="px-3 py-2 font-mono text-xs text-muted sm:text-sm">
                                {field.type}
                              </td>
                              <td className="px-3 py-2 text-muted">{field.description}</td>
                            </tr>
                          ))}
                        </tbody>
                      </TableWrap>
                    </div>
                  )}

                  <CodeBlock title="Пример запроса" code={endpoint.curl} />
                  <CodeBlock
                    title="Пример ответа 200 (JSON)"
                    code={JSON.stringify(endpoint.response, null, 2)}
                  />

                  {endpoint.notes && (
                    <ul className="space-y-1.5 text-sm leading-relaxed text-muted">
                      {endpoint.notes.map((note) => (
                        <li key={note} className="flex gap-2.5">
                          <span
                            aria-hidden="true"
                            className="mt-2 size-1.5 shrink-0 rounded-full bg-secondary"
                          />
                          <span>{note}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </Card>
              ))}
            </div>
          </DocsSection>

          <DocsSection id="errors" title="Ошибки">
            <p className="text-sm leading-relaxed text-muted">
              При ошибке API возвращает JSON с полем{" "}
              <code className="rounded bg-surface px-1.5 py-0.5 font-mono text-xs text-foreground sm:text-sm">
                error
              </code>
              . Проверка ключа выполняется раньше проверки параметров, а лимит — раньше обращения
              к данным.
            </p>
            <div className="space-y-4">
              {docs.errors.map((error) => (
                <Card key={`${error.status}-${error.title}`} className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={errorBadgeVariant(error.status)}>{error.status}</Badge>
                    <h3 className="text-base font-semibold text-foreground">{error.title}</h3>
                  </div>
                  <p className="text-sm leading-relaxed text-muted">{error.description}</p>
                  <CodeBlock title="Пример ответа" code={JSON.stringify(error.example, null, 2)} />
                  {error.headers && error.headers.length > 0 && (
                    <p className="text-xs text-muted">
                      Дополнительный заголовок ответа:{" "}
                      {error.headers.map((header) => (
                        <code
                          key={header}
                          className="rounded bg-background px-1.5 py-0.5 font-mono text-xs text-foreground"
                        >
                          {header}
                        </code>
                      ))}
                    </p>
                  )}
                </Card>
              ))}
            </div>
          </DocsSection>

          <DocsSection id="limits" title="Лимиты и статистика">
            <div className="grid gap-4 sm:grid-cols-2">
              <Card className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                  Лимит запросов
                </p>
                <p className="text-3xl font-bold tracking-tight text-foreground">
                  {docs.rateLimit.requestsPerHour}
                  <span className="ml-2 text-sm font-medium text-muted">запросов в час</span>
                </p>
                <p className="text-sm leading-relaxed text-muted">
                  На каждый API-ключ отдельно. При превышении — статус 429 и заголовок{" "}
                  <code className="font-mono text-xs text-foreground">
                    {docs.rateLimit.retryAfterHeader}
                  </code>{" "}
                  с числом секунд до следующей попытки.
                </p>
              </Card>

              <Card className="space-y-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                  Пагинация списка
                </p>
                <dl className="space-y-1.5 text-sm">
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-muted">limit по умолчанию</dt>
                    <dd className="font-mono font-medium text-foreground">
                      {docs.pagination.defaultLimit}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-muted">limit максимум</dt>
                    <dd className="font-mono font-medium text-foreground">
                      {docs.pagination.maxLimit}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-muted">offset по умолчанию</dt>
                    <dd className="font-mono font-medium text-foreground">
                      {docs.pagination.defaultOffset}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-muted">offset минимум</dt>
                    <dd className="font-mono font-medium text-foreground">0</dd>
                  </div>
                </dl>
              </Card>
            </div>

            <Card>
              <p className="text-sm leading-relaxed text-muted">{docs.rateLimit.note}</p>
            </Card>
          </DocsSection>

          <DocsSection id="cors" title="CORS и кэширование">
            <Card className="space-y-4">
              <dl className="grid gap-3 sm:grid-cols-2">
                {corsRows.map((row) => (
                  <div key={row.label} className="min-w-0 space-y-1">
                    <dt className="text-xs font-semibold uppercase tracking-wide text-muted">
                      {row.label}
                    </dt>
                    <dd>
                      <code className="inline-block break-all rounded-md bg-background px-2 py-1 font-mono text-xs text-foreground sm:text-sm">
                        {row.value}
                      </code>
                    </dd>
                  </div>
                ))}
              </dl>
              <p className="text-sm leading-relaxed text-muted">{docs.cors.note}</p>
            </Card>
          </DocsSection>
        </div>
      </div>
    </div>
  );
}
