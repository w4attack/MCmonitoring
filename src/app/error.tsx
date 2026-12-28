"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Button, buttonClasses } from "@/components/ui/Button";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Page error:", error.message);
  }, [error]);

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col items-center gap-4 px-4 py-16 text-center sm:px-6">
      <p className="text-sm font-semibold text-offline">Ошибка</p>
      <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
        Что-то пошло не так
      </h1>
      <p className="text-muted">
        Не удалось загрузить страницу. Попробуйте обновить её или вернитесь в каталог.
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <Button onClick={reset}>Попробовать снова</Button>
        <Link href="/" className={buttonClasses({ variant: "secondary" })}>
          Вернуться в каталог
        </Link>
      </div>
    </main>
  );
}
