import Link from "next/link";
import { buttonClasses } from "@/components/ui/Button";

export default function NotFound() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col items-center gap-4 px-4 py-16 text-center sm:px-6">
      <p className="text-sm font-semibold text-primary">404</p>
      <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
        Страница не найдена
      </h1>
      <p className="text-muted">
        Возможно, сервер удалён или ещё не прошёл модерацию. Проверьте адрес или вернитесь в
        каталог.
      </p>
      <Link href="/" prefetch={false} className={buttonClasses()}>
        Вернуться в каталог
      </Link>
    </main>
  );
}
