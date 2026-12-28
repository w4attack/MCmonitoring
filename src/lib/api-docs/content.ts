import { getSiteUrl, normalizeSiteUrl } from "@/lib/seo/site-url";

export const API_DOCS_MONETIZATION_NOTE =
  "Цены и выплаты пока недоступны. Публичный API работает бесплатно; платные тарифы и выплаты владельцам серверов не подключены и появятся только в будущих версиях.";

export const API_DOCS_KEY_PLACEHOLDER = "mcm_REPLACE_ME";
export const API_DOCS_ADMIN_PATH = "/admin/api-keys";
export const API_DOCS_AUTH_HEADER = "X-API-Key";

export const API_DOCS_AUTH_NOTES = [
  "Передавайте ключ в заголовке X-API-Key при каждом запросе к API.",
  "Ключ начинается с mcm_ и показывается один раз при создании в админ-панели.",
  "В базе хранится только SHA-256-хеш ключа. Потерянный ключ нельзя восстановить — создайте новый и отзовите старый.",
  "Отозванный ключ сразу перестаёт работать. Не публикуйте ключ в открытых репозиториях, лаунчерах и скриншотах.",
];

export const API_DOCS_KEY_STEPS = [
  "Войдите в админ-панель MCmonitoring.",
  "Откройте раздел «API-ключи».",
  "Нажмите «Создать ключ», укажите название и сразу скопируйте показанный ключ.",
];

export const API_DOCS_PAGINATION = {
  defaultLimit: 50,
  minLimit: 1,
  maxLimit: 100,
  defaultOffset: 0,
} as const;

export const API_DOCS_RATE_LIMIT = {
  requestsPerHour: 300,
  retryAfterHeader: "Retry-After",
} as const;

export const API_DOCS_CORS = {
  origin: "*",
  methods: "GET, OPTIONS",
  allowHeaders: "X-API-Key",
  preflight: "204 No Content",
  cacheControl: "no-store",
} as const;

export interface ApiDocQueryParam {
  name: string;
  type: string;
  defaultValue: string;
  description: string;
}

export interface ApiDocResponseField {
  name: string;
  type: string;
  description: string;
}

export interface ApiDocEndpoint {
  id: string;
  method: "GET";
  path: string;
  title: string;
  description: string;
  curl: string;
  response: Record<string, unknown>;
  queryParams?: ApiDocQueryParam[];
  responseFields?: ApiDocResponseField[];
  notes?: string[];
}

export interface ApiDocError {
  status: number;
  title: string;
  description: string;
  example: Record<string, unknown>;
  headers?: string[];
}

export interface ApiDocsContent {
  siteUrl: string;
  apiBaseUrl: string;
  adminKeyPath: string;
  authHeader: string;
  keyPlaceholder: string;
  keyHeaderExample: string;
  authNotes: string[];
  keySteps: string[];
  quickStartCurl: string;
  jsExample: string;
  endpoints: ApiDocEndpoint[];
  errors: ApiDocError[];
  pagination: typeof API_DOCS_PAGINATION;
  rateLimit: typeof API_DOCS_RATE_LIMIT & { note: string };
  cors: typeof API_DOCS_CORS & { note: string };
  monetizationNote: string;
}

const HOST_PATTERN = /^(?:[a-z0-9-]+(?:\.[a-z0-9-]+)*|\[[0-9a-f:]+\])(?::\d{1,5})?$/i;

export function resolveDocsSiteUrl(input: {
  host?: string | null;
  proto?: string | null;
  fallback?: string;
} = {}): string {
  const fallback = normalizeSiteUrl(input.fallback ?? getSiteUrl());
  const host = input.host?.split(",")[0]?.trim() ?? "";
  if (!host || !HOST_PATTERN.test(host)) return fallback;

  const rawProto = input.proto?.split(",")[0]?.trim().toLowerCase();
  const local = /^(localhost|127\.0\.0\.1|\[::1\])(?::|$)/i.test(host);
  const proto = rawProto === "http" || rawProto === "https" ? rawProto : local ? "http" : "https";
  return normalizeSiteUrl(`${proto}://${host}`);
}

function samplePeriod(
  period: "day" | "week" | "month",
  bucketStart: string,
): Record<string, unknown> {
  return {
    period,
    buckets: [
      {
        bucketStart,
        uptime: 100,
        avgPlayers: 38.5,
        peakPlayers: 44,
        checksTotal: 12,
        checksOnline: 12,
      },
    ],
    summary: {
      uptime: 99.6,
      avgPlayers: 39.1,
      peakPlayers: 44,
      checksTotal: 288,
      checksOnline: 287,
    },
  };
}

export function buildApiDocs(siteUrl: string): ApiDocsContent {
  const site = normalizeSiteUrl(siteUrl);
  const apiBaseUrl = `${site}/api/v1`;
  const key = API_DOCS_KEY_PLACEHOLDER;
  const quickStartCurl = `curl "${apiBaseUrl}/servers?limit=10&offset=0" \\
  -H "${API_DOCS_AUTH_HEADER}: ${key}"`;

  const jsExample = `const response = await fetch("${apiBaseUrl}/servers?limit=10", {
  headers: { "${API_DOCS_AUTH_HEADER}": "${key}" },
});

const data = await response.json();
if (!response.ok) {
  throw new Error(data.error ?? "Ошибка API");
}
console.log(data.servers);`;

  const listResponse: Record<string, unknown> = {
    servers: [
      {
        id: "8f1c2a7e-4b1d-4a36-9d0e-2f6c9b7a1c3d",
        slug: "example-server",
        name: "Example Server",
        ip: "play.example.com",
        port: 25565,
        edition: "java",
        status: "online",
        playersOnline: 42,
        playersMax: 100,
        tags: ["Выживание", "Без вайпов"],
        uptime24h: 99.6,
        avgPlayers24h: 37.4,
      },
    ],
    pagination: {
      limit: API_DOCS_PAGINATION.defaultLimit,
      offset: API_DOCS_PAGINATION.defaultOffset,
      total: 1,
    },
  };

  const detailResponse: Record<string, unknown> = {
    server: {
      id: "8f1c2a7e-4b1d-4a36-9d0e-2f6c9b7a1c3d",
      slug: "example-server",
      name: "Example Server",
      description: "Уютный сервер выживания с дружелюбным сообществом.",
      ip: "play.example.com",
      port: 25565,
      edition: "java",
      tags: ["Выживание", "Без вайпов"],
      websiteUrl: "https://example.com",
      discordUrl: null,
      verified: true,
      featured: false,
      createdAt: "2026-12-01T10:00:00.000Z",
      status: "online",
      playersOnline: 42,
      playersMax: 100,
    },
    lastCheck: {
      checkedAt: "2026-12-28T16:00:00.000Z",
      online: true,
      playersOnline: 42,
      playersMax: 100,
      latencyMs: 24,
      version: "Paper 1.21.4",
      motd: "Example Server",
    },
    stats: {
      day: samplePeriod("day", "2026-12-28T15:00:00.000Z"),
      week: samplePeriod("week", "2026-12-22T00:00:00.000Z"),
      month: samplePeriod("month", "2026-11-29T00:00:00.000Z"),
    },
  };

  const endpoints: ApiDocEndpoint[] = [
    {
      id: "list-servers",
      method: "GET",
      path: "/api/v1/servers",
      title: "Список серверов",
      description:
        "Возвращает одобренные серверы каталога с краткой статистикой. Сначала идут выделенные серверы, затем новые по дате создания.",
      curl: `curl "${apiBaseUrl}/servers?limit=10&offset=0" \\
  -H "${API_DOCS_AUTH_HEADER}: ${key}"`,
      queryParams: [
        {
          name: "limit",
          type: "целое число",
          defaultValue: String(API_DOCS_PAGINATION.defaultLimit),
          description: `Сколько серверов вернуть. От ${API_DOCS_PAGINATION.minLimit} до ${API_DOCS_PAGINATION.maxLimit}.`,
        },
        {
          name: "offset",
          type: "целое число",
          defaultValue: String(API_DOCS_PAGINATION.defaultOffset),
          description: "Сколько серверов пропустить перед началом выборки. Не меньше 0.",
        },
      ],
      responseFields: [
        { name: "id", type: "string (uuid)", description: "Идентификатор сервера." },
        { name: "slug", type: "string", description: "Слаг для ссылки на страницу сервера." },
        { name: "name", type: "string", description: "Название сервера." },
        { name: "ip", type: "string", description: "Адрес для подключения." },
        { name: "port", type: "number", description: "Порт сервера." },
        { name: "edition", type: '"java" | "bedrock"', description: "Издание Minecraft." },
        {
          name: "status",
          type: '"online" | "offline" | "unknown"',
          description: "Статус по последней проверке.",
        },
        {
          name: "playersOnline",
          type: "number | null",
          description: "Игроков онлайн; null, если данных нет.",
        },
        {
          name: "playersMax",
          type: "number | null",
          description: "Максимум игроков; null, если данных нет.",
        },
        { name: "tags", type: "string[]", description: "Теги сервера." },
        {
          name: "uptime24h",
          type: "number | null",
          description: "Аптайм за 24 часа в процентах; null, если проверок не было.",
        },
        {
          name: "avgPlayers24h",
          type: "number | null",
          description: "Средний онлайн за 24 часа; null, если данных нет.",
        },
      ],
      response: listResponse,
      notes: [
        "Возвращаются только одобренные серверы; ожидающие и отклонённые заявки в список не попадают.",
        "Поле pagination содержит limit, offset и общее количество подходящих серверов total.",
      ],
    },
    {
      id: "server-detail",
      method: "GET",
      path: "/api/v1/servers/{slug}",
      title: "Детали сервера",
      description:
        "Возвращает подробную карточку одобренного сервера, последнюю проверку и агрегированную статистику за день, неделю и месяц.",
      curl: `curl "${apiBaseUrl}/servers/example-server" \\
  -H "${API_DOCS_AUTH_HEADER}: ${key}"`,
      response: detailResponse,
      notes: [
        "Возвращаются только одобренные серверы; ожидающие, отклонённые и неизвестные слаги получают 404.",
        "lastCheck равен null, если сервер ещё ни разу не проверяли; иначе содержит checkedAt, online, игроков, задержку, версию и MOTD.",
        "stats.day, stats.week и stats.month содержат period, summary и buckets. В примере показан один бакет для краткости.",
        "buckets для day строятся по часам (UTC), для week и month — по дням (UTC). Показатели summary равны null, если данных за период нет.",
      ],
    },
  ];

  const errors: ApiDocError[] = [
    {
      status: 400,
      title: "Некорректные параметры запроса",
      description:
        "Проверяется только список серверов. Поле errors содержит сообщения по конкретным параметрам; запрос с ошибкой не выполняется.",
      example: {
        error: "Некорректные параметры запроса",
        errors: {
          limit: "Параметр limit должен быть целым числом от 1 до 100.",
        },
      },
    },
    {
      status: 401,
      title: "Нет API-ключа",
      description: "Заголовок X-API-Key отсутствует или пустой.",
      example: {
        error: "Требуется API-ключ в заголовке X-API-Key.",
      },
    },
    {
      status: 401,
      title: "Неверный или отозванный ключ",
      description: "Ключ не найден, отозван или превышает допустимую длину.",
      example: {
        error: "Недействительный API-ключ.",
      },
    },
    {
      status: 404,
      title: "Сервер не найден",
      description: "Слаг не существует, либо сервер ещё не одобрен или отклонён.",
      example: {
        error: "Сервер не найден.",
      },
    },
    {
      status: 429,
      title: "Превышен лимит запросов",
      description:
        "На один ключ разрешено 300 запросов в час. Повторите запрос после времени, указанного в заголовке Retry-After (в секундах).",
      example: {
        error: "Превышен лимит запросов. Попробуйте позже.",
        code: "rate_limited",
      },
      headers: ["Retry-After"],
    },
    {
      status: 500,
      title: "Ошибка сервера",
      description: "Внутренняя ошибка или недоступность базы данных. Подробности не раскрываются.",
      example: {
        error: "Не удалось обработать запрос. Попробуйте позже.",
      },
    },
  ];

  return {
    siteUrl: site,
    apiBaseUrl,
    adminKeyPath: API_DOCS_ADMIN_PATH,
    authHeader: API_DOCS_AUTH_HEADER,
    keyPlaceholder: key,
    keyHeaderExample: `${API_DOCS_AUTH_HEADER}: ${key}`,
    authNotes: API_DOCS_AUTH_NOTES,
    keySteps: API_DOCS_KEY_STEPS,
    quickStartCurl,
    jsExample,
    endpoints,
    errors,
    pagination: API_DOCS_PAGINATION,
    rateLimit: {
      ...API_DOCS_RATE_LIMIT,
      note: "Лимит считается отдельно для каждого ключа в скользящем окне 1 час и хранится в памяти экземпляра сервера, поэтому после перезапуска или на другом экземпляре окно может сбрасываться. Успешные ответы со статусом 200 учитываются в дневной статистике ключа по UTC и видны в админ-панели; ошибки 400/401/404/429/500 не учитываются.",
    },
    cors: {
      ...API_DOCS_CORS,
      note: "Кросс-доменные GET-запросы разрешены без cookie. Preflight-запрос OPTIONS возвращает 204 No Content с теми же CORS-заголовками. Ответы не кэшируются (Cache-Control: no-store).",
    },
    monetizationNote: API_DOCS_MONETIZATION_NOTE,
  };
}
