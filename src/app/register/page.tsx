import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { RegisterForm } from "@/components/account/RegisterForm";
import { getCurrentUser } from "@/lib/accounts";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Регистрация",
};

export default async function RegisterPage() {
  const user = await getCurrentUser();
  if (user) redirect("/account");

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-6 px-4 py-10 sm:px-6 sm:py-16">
      <header className="space-y-2">
        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          Регистрация
        </h1>
        <p className="text-sm text-muted sm:text-base">
          Создайте аккаунт, чтобы отправлять серверы от своего имени. Почта не нужна — только
          юзернейм и пароль.
        </p>
      </header>

      <RegisterForm />

      <p className="text-center text-sm text-muted">
        Уже есть аккаунт?{" "}
        <Link
          href="/login"
          className="font-medium text-secondary underline-offset-4 hover:underline"
        >
          Войти
        </Link>
      </p>
    </div>
  );
}
