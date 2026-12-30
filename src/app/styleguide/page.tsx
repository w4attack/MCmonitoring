import type { Metadata } from "next";
import Link from "next/link";
import { Alert } from "@/components/ui/Alert";
import { Badge, StatusBadge } from "@/components/ui/Badge";
import { Button, buttonClasses } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Skeleton } from "@/components/ui/Skeleton";
import { BrandMark } from "@/components/ui/BrandMark";
import { PixelTerrain } from "@/components/ui/PixelTerrain";
import { Textarea } from "@/components/ui/Textarea";
import { cn } from "@/lib/cn";

export const metadata: Metadata = {
  title: "Дизайн-система",
  description: "Палитра, компоненты и состояния интерфейса MCmonitoring",
};

const palette = [
  { name: "background", hex: "#0B1020", usage: "Фон страницы", swatch: "bg-background" },
  { name: "surface", hex: "#121A2E", usage: "Карточки и панели", swatch: "bg-surface" },
  { name: "border", hex: "#22304A", usage: "Рамки и разделители", swatch: "bg-border" },
  { name: "primary", hex: "#22C55E", usage: "Основные действия", swatch: "bg-primary" },
  { name: "secondary", hex: "#38BDF8", usage: "Ссылки и акценты", swatch: "bg-secondary" },
  { name: "foreground", hex: "#E6EDF7", usage: "Основной текст", swatch: "bg-foreground" },
  { name: "muted", hex: "#94A3B8", usage: "Второстепенный текст", swatch: "bg-muted" },
  { name: "offline", hex: "#EF4444", usage: "Ошибки и офлайн", swatch: "bg-offline" },
  { name: "warning", hex: "#F59E0B", usage: "Предупреждения", swatch: "bg-warning" },
  { name: "gold", hex: "#FACC15", usage: "VIP и награды", swatch: "bg-gold" },
];

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-4">
      <div className="space-y-1">
        <h2 className="text-xl font-bold text-foreground sm:text-2xl">{title}</h2>
        {description && <p className="text-sm text-muted">{description}</p>}
      </div>
      {children}
    </section>
  );
}

export default function StyleguidePage() {
  return (
    <div className="mx-auto w-full max-w-6xl space-y-10 px-4 py-8 sm:px-6 sm:py-10">
      <header className="relative overflow-hidden rounded-2xl border border-border bg-surface p-5 pb-16 sm:p-7 sm:pb-20">
        <div aria-hidden="true" className="blueprint-grid absolute inset-0 opacity-70" />
        <div className="relative space-y-2">
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Дизайн-система
          </h1>
          <p className="max-w-2xl text-sm text-muted sm:text-base">
            Палитра, типографика и базовые компоненты MCmonitoring. Все цвета берутся из
            токенов темы, интерфейс собран mobile-first.
          </p>
        </div>
        <PixelTerrain className="pointer-events-none absolute inset-x-0 bottom-0 h-14 opacity-70 sm:h-16" />
      </header>

      <Section title="Палитра" description="Токены объявлены один раз в globals.css (@theme).">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {palette.map((color) => (
            <Card key={color.name} className="p-3">
              <div className={cn("h-14 rounded-xl border border-border", color.swatch)} />
              <p className="mt-2 text-sm font-semibold text-foreground">{color.name}</p>
              <p className="text-xs text-muted">
                {color.hex} · {color.usage}
              </p>
            </Card>
          ))}
        </div>
      </Section>

      <Section
        title="Фирменные элементы"
        description="Куб-знак и пиксельный рельеф собираются из токенов темы."
      >
        <Card className="grid gap-5 sm:grid-cols-2">
          <div className="flex items-center gap-4">
            <div className="grid size-16 shrink-0 place-items-center rounded-2xl border border-border bg-background">
              <BrandMark className="size-12" />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-semibold text-foreground">BrandMark</p>
              <p className="text-xs text-muted">Знак в шапке, подвале и служебных панелях.</p>
            </div>
          </div>
          <div className="overflow-hidden rounded-xl border border-border bg-background">
            <PixelTerrain className="h-20" />
          </div>
        </Card>
      </Section>

      <Section title="Типографика">
        <Card className="space-y-3">
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Заголовок H1</h1>
          <h2 className="text-2xl font-bold text-foreground">Заголовок H2</h2>
          <h3 className="text-lg font-semibold text-foreground">Заголовок H3</h3>
          <p className="text-base text-foreground">
            Основной текст: описание сервера, инструкции и подсказки пользователю.
          </p>
          <p className="text-sm text-muted">
            Второстепенный текст: служебные подписи, даты и пояснения.
          </p>
        </Card>
      </Section>

      <Section title="Кнопки" description="Основные кнопки на мобильных не ниже 44 px по высоте.">
        <Card className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <Button>Основная</Button>
            <Button variant="secondary">Вторичная</Button>
            <Button variant="ghost">Прозрачная</Button>
            <Button variant="danger">Удалить</Button>
            <Button disabled>Недоступно</Button>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button size="sm">Маленькая</Button>
            <Button size="md">Средняя</Button>
            <Button size="lg">Большая</Button>
            <Link href="/styleguide" className={buttonClasses({ variant: "secondary" })}>
              Ссылка-кнопка
            </Link>
          </div>
        </Card>
      </Section>

      <Section title="Бейджи и статусы">
        <Card className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status="online" />
            <StatusBadge status="offline" />
            <StatusBadge status="unknown" />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="success">Успех</Badge>
            <Badge variant="offline">Ошибка</Badge>
            <Badge variant="warning">Предупреждение</Badge>
            <Badge variant="info">Java</Badge>
            <Badge variant="gold">Проверенный</Badge>
            <Badge variant="neutral">Bedrock</Badge>
          </div>
        </Card>
      </Section>

      <Section title="Карточки" description="Пример карточки сервера в каталоге.">
        <div className="grid gap-4 sm:grid-cols-2">
          <Card className="space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <h3 className="min-w-0 text-lg font-semibold text-foreground">
                Лучший выживальческий сервер
              </h3>
              <StatusBadge status="online" />
            </div>
            <div className="flex flex-wrap gap-2">
              <Badge variant="info">Java</Badge>
              <Badge>Выживание</Badge>
              <Badge>PvP</Badge>
            </div>
            <p className="text-sm text-muted">
              Игроков: <span className="font-semibold text-foreground">42 / 100</span>
            </p>
            <p className="break-all rounded-xl border border-border bg-background px-3 py-2 font-mono text-sm text-secondary">
              play.example.com:25565
            </p>
          </Card>
          <Card className="space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <h3 className="min-w-0 text-lg font-semibold text-foreground">
                Bedrock-сервер для друзей
              </h3>
              <StatusBadge status="offline" />
            </div>
            <div className="flex flex-wrap gap-2">
              <Badge variant="info">Bedrock</Badge>
              <Badge>Мини-игры</Badge>
              <Badge>Креатив</Badge>
            </div>
            <p className="text-sm text-muted">Последняя проверка: 5 минут назад</p>
            <p className="break-all rounded-xl border border-border bg-background px-3 py-2 font-mono text-sm text-secondary">
              bedrock.example.com:19132
            </p>
          </Card>
        </div>
      </Section>

      <Section title="Поля формы" description="Подписи, подсказки и сообщения об ошибках на русском.">
        <Card className="grid gap-4 md:grid-cols-2">
          <Input label="Название сервера" placeholder="Например, Мой сервер" required />
          <Input
            label="IP или домен"
            placeholder="play.example.com"
            hint="Без протокола http:// и без пробелов"
          />
          <Input
            label="Email для связи"
            type="email"
            defaultValue="owner@example"
            error="Некорректный email"
            required
          />
          <Select label="Издание" defaultValue="java">
            <option value="java">Java</option>
            <option value="bedrock">Bedrock</option>
          </Select>
          <Textarea
            label="Описание"
            placeholder="Расскажите о сервере"
            hint="От 10 до 500 символов"
            className="md:col-span-2"
          />
          <Input label="Недоступное поле" defaultValue="Нельзя изменить" disabled />
          <Button className="w-fit">Отправить заявку</Button>
        </Card>
      </Section>

      <Section title="Уведомления">
        <div className="space-y-3">
          <Alert variant="info" title="Информация">
            Проверка серверов запускается каждые 5 минут.
          </Alert>
          <Alert variant="success" title="Готово">
            Сервер добавлен и отправлен на модерацию.
          </Alert>
          <Alert variant="warning" title="Внимание">
            Сервер не отвечает уже 15 минут.
          </Alert>
          <Alert variant="error" title="Ошибка">
            Не удалось сохранить форму. Проверьте поля и попробуйте снова.
          </Alert>
        </div>
      </Section>

      <Section title="Пустые состояния и загрузка">
        <div className="space-y-4">
          <EmptyState
            title="Серверы не найдены"
            description="Попробуйте изменить поисковый запрос или сбросить фильтры."
            action={
              <Link href="/" className={buttonClasses({ variant: "secondary" })}>
                Сбросить фильтры
              </Link>
            }
          />
          <Card className="space-y-3">
            <Skeleton className="h-5 w-1/2" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-3/4" />
          </Card>
        </div>
      </Section>
    </div>
  );
}
