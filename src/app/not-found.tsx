import Link from "next/link";
import { buttonClasses } from "@/components/ui/Button";
import { cn } from "@/lib/cn";

const PIXELS = [true, true, true, true, false, true, false, true, false];

export default function NotFound() {
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col items-center gap-4 px-4 py-16 text-center sm:px-6 sm:py-24">
      <div
        aria-hidden="true"
        className="grid grid-cols-3 gap-1.5 rounded-2xl border border-border bg-surface p-4"
      >
        {PIXELS.map((filled, index) => (
          <span
            key={index}
            className={cn("size-3 rounded-sm", filled ? "bg-primary" : "bg-border/50")}
          />
        ))}
      </div>
      <p className="font-mono text-sm font-semibold text-primary">404</p>
      <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
        Страница не найдена
      </h1>
      <p className="max-w-md text-muted">
        Возможно, сервер удалён или ещё не прошёл модерацию. Проверьте адрес или вернитесь в
        каталог.
      </p>
      <Link href="/" prefetch={false} className={buttonClasses()}>
        Вернуться в каталог
      </Link>
    </div>
  );
}
