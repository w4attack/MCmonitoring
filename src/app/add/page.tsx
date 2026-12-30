import type { Metadata } from "next";
import Link from "next/link";
import { getCurrentUser } from "@/lib/accounts/guard";
import { loadSubmissionContactMode } from "@/lib/settings/repository";
import {
  resolveSubmissionContactMode,
  type ResolvedSubmissionContactMode,
} from "@/lib/submissions/contact-policy";
import { createAdminClient } from "@/lib/supabase/admin";
import { AddServerForm } from "@/components/add/AddServerForm";
import { Badge } from "@/components/ui/Badge";
import { PixelTerrain } from "@/components/ui/PixelTerrain";

export const metadata: Metadata = {
  title: "Добавить сервер",
  description: "Отправьте заявку на добавление Minecraft-сервера в каталог MCmonitoring.",
};

export default async function AddServerPage() {
  const user = await getCurrentUser();
  let contactEmailMode: ResolvedSubmissionContactMode = "required";
  try {
    contactEmailMode = await resolveSubmissionContactMode(user, () =>
      loadSubmissionContactMode(createAdminClient()),
    );
  } catch {
    contactEmailMode = "required";
  }

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 px-4 py-6 sm:px-6 sm:py-10">
      <header className="relative overflow-hidden rounded-2xl border border-border bg-surface p-5 pb-16 sm:p-7 sm:pb-20">
        <div aria-hidden="true" className="blueprint-grid absolute inset-0 opacity-70" />
        <div className="relative space-y-3">
          <Badge variant="info">Заявка на добавление</Badge>
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Добавить сервер
          </h1>
          <p className="max-w-xl text-sm leading-relaxed text-muted sm:text-base">
            Заполните форму — мы проверим сервер и добавим его в каталог. Обязательные поля
            отмечены звёздочкой.
          </p>
        </div>
        <PixelTerrain className="pointer-events-none absolute inset-x-0 bottom-0 h-14 opacity-70 sm:h-16" />
      </header>

      <AddServerForm contactEmailMode={contactEmailMode} />

      <Link
        href="/"
        className="inline-flex text-sm font-medium text-secondary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary"
      >
        ← Вернуться в каталог
      </Link>
    </div>
  );
}
