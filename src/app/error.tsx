"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Button, buttonClasses } from "@/components/ui/Button";
import { cn } from "@/lib/cn";

const PIXELS = [true, true, true, true, false, true, false, true, false];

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
    <div className="mx-auto flex w-full max-w-2xl flex-col items-center gap-4 px-4 py-16 text-center sm:px-6 sm:py-24">
      <div
        aria-hidden="true"
        className="grid grid-cols-3 gap-1.5 rounded-2xl border border-border bg-surface p-4"
      >
        {PIXELS.map((filled, index) => (
          <span
            key={index}
            className={cn("size-3 rounded-sm", filled ? "bg-offline" : "bg-border/50")}
          />
        ))}
      </div>
      <p className="font-mono text-sm font-semibold text-offline">Ошибка</p>
      <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
        Что-то пошло не так
      </h1>
      <p className="max-w-md text-muted">
        Не удалось загрузить страницу. Попробуйте обновить её или вернитесь в каталог.
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <Button onClick={reset}>Попробовать снова</Button>
        <Link href="/" className={buttonClasses({ variant: "secondary" })}>
          Вернуться в каталог
        </Link>
      </div>
    </div>
  );
}
