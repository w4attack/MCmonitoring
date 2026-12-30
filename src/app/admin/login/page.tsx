import type { Metadata } from "next";
import { LoginForm } from "@/components/admin/LoginForm";
import { Alert } from "@/components/ui/Alert";
import { BrandMark } from "@/components/ui/BrandMark";

export const metadata: Metadata = {
  title: "Вход в админ-панель",
  robots: { index: false, follow: false },
};

const REASON_MESSAGES: Record<string, { message: string; variant: "warning" | "error" }> = {
  expired: { message: "Сессия истекла. Войдите снова.", variant: "warning" },
  forbidden: {
    message: "Доступ запрещён: этот email не входит в список администраторов.",
    variant: "error",
  },
  unavailable: {
    message: "Не удалось проверить сессию. Войдите снова.",
    variant: "warning",
  },
};

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ reason?: string }>;
}) {
  const { reason } = await searchParams;
  const notice = reason ? REASON_MESSAGES[reason] : undefined;

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-6 px-4 py-10 sm:px-6 sm:py-16">
      <header className="relative overflow-hidden rounded-2xl border border-border bg-surface p-5 sm:p-6">
        <div aria-hidden="true" className="blueprint-grid absolute inset-0 opacity-70" />
        <div className="relative space-y-2">
          <p className="flex items-center gap-2 text-sm font-semibold text-secondary">
            <BrandMark className="size-7" />
            Админ-панель
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Вход в админ-панель
          </h1>
          <p className="text-sm text-muted sm:text-base">
            Введите email и пароль администратора, чтобы продолжить.
          </p>
        </div>
      </header>

      {notice && <Alert variant={notice.variant}>{notice.message}</Alert>}

      <LoginForm />

      <p className="text-center text-xs text-muted">
        Доступ только для администратора сайта.
      </p>
    </div>
  );
}
