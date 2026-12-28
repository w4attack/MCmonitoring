import type { Metadata } from "next";
import Link from "next/link";
import { AddServerForm } from "@/components/add/AddServerForm";

export const metadata: Metadata = {
  title: "Добавить сервер",
  description: "Отправьте заявку на добавление Minecraft-сервера в каталог MCmonitoring.",
};

export default function AddServerPage() {
  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 px-4 py-8 sm:px-6 sm:py-10">
      <header className="space-y-2">
        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          Добавить сервер
        </h1>
        <p className="text-sm text-muted sm:text-base">
          Заполните форму — мы проверим сервер и добавим его в каталог. Обязательные поля
          отмечены звёздочкой.
        </p>
      </header>

      <AddServerForm />

      <Link
        href="/"
        className="inline-flex text-sm font-medium text-secondary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary"
      >
        ← Вернуться в каталог
      </Link>
    </div>
  );
}
