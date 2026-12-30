import Link from "next/link";
import { ALLOWED_TAGS } from "@/lib/validation/server-schema";
import type { CatalogQuery } from "@/lib/catalog";
import { hasActiveFilters } from "@/lib/catalog";
import { Button, buttonClasses } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";

export function CatalogFilters({ query }: { query: CatalogQuery }) {
  return (
    <form
      method="get"
      action="/"
      className="rounded-2xl border border-border bg-surface p-4 sm:p-5"
      aria-label="Поиск и фильтры серверов"
    >
      <div className="mb-4 flex items-center gap-2.5">
        <span
          aria-hidden="true"
          className="grid size-8 shrink-0 place-items-center rounded-lg border border-border bg-background text-secondary"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            className="size-4"
          >
            <path d="M4 7h16M7 12h10M10 17h4" />
          </svg>
        </span>
        <div>
          <p className="text-sm font-semibold text-foreground">Поиск и фильтры</p>
          <p className="text-xs text-muted">Название, издание, жанр и сортировка</p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="sm:col-span-2 lg:col-span-4">
          <Input
            label="Поиск по названию"
            name="q"
            defaultValue={query.q}
            placeholder="Например, Выживание"
          />
        </div>
        <Select label="Издание" name="edition" defaultValue={query.edition ?? ""}>
          <option value="">Любое издание</option>
          <option value="java">Java</option>
          <option value="bedrock">Bedrock</option>
        </Select>
        <Select label="Жанр" name="tag" defaultValue={query.tag ?? ""}>
          <option value="">Любой жанр</option>
          {ALLOWED_TAGS.map((tag) => (
            <option key={tag} value={tag}>
              {tag}
            </option>
          ))}
        </Select>
        <Select label="Сортировка" name="sort" defaultValue={query.sort}>
          <option value="newest">Сначала новые</option>
          <option value="players">По игрокам онлайн</option>
          <option value="uptime">По аптайму за 24 часа</option>
        </Select>
        <label className="flex min-h-11 cursor-pointer items-center gap-2.5 self-end rounded-xl border border-border bg-background/80 px-3.5 text-sm text-foreground transition-colors hover:border-muted/60">
          <input
            type="checkbox"
            name="online"
            value="1"
            defaultChecked={query.onlineOnly}
            className="size-5 accent-primary"
          />
          Только онлайн
        </label>
        <div className="flex flex-wrap items-center gap-3 sm:col-span-2 lg:col-span-4">
          <Button type="submit">Применить</Button>
          {hasActiveFilters(query) && (
            <Link href="/" className={buttonClasses({ variant: "secondary" })}>
              Сбросить фильтры
            </Link>
          )}
        </div>
      </div>
    </form>
  );
}
