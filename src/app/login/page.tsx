import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/account/LoginForm";
import { getCurrentUser } from "@/lib/accounts";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Вход",
};

export default async function LoginPage() {
  const user = await getCurrentUser();
  if (user) redirect("/account");

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-6 px-4 py-10 sm:px-6 sm:py-16">
      <header className="space-y-2">
        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">Вход</h1>
        <p className="text-sm text-muted sm:text-base">
          Войдите в аккаунт, чтобы отправлять серверы от своего имени.
        </p>
      </header>

      <LoginForm />

      <p className="text-center text-sm text-muted">
        Нет аккаунта?{" "}
        <Link
          href="/register"
          className="font-medium text-secondary underline-offset-4 hover:underline"
        >
          Зарегистрироваться
        </Link>
      </p>
    </div>
  );
}
