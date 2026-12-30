import type { Metadata } from "next";
import { AccountLogoutButton } from "@/components/account/AccountLogoutButton";
import { PasswordChangeForm } from "@/components/account/PasswordChangeForm";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { requireAccountPage } from "@/lib/accounts";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Аккаунт",
};

export default async function AccountPage() {
  const user = await requireAccountPage();

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-10 sm:px-6 sm:py-16">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Аккаунт
          </h1>
          <p className="break-words text-sm text-muted sm:text-base">
            Вы вошли как <span className="font-semibold text-foreground">{user.username}</span>.
          </p>
        </div>
        <AccountLogoutButton />
      </header>

      <Card className="space-y-4">
        <h2 className="text-lg font-semibold text-foreground">Смена пароля</h2>
        <PasswordChangeForm />
      </Card>

      <Card className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-lg font-semibold text-foreground">Почта</h2>
          <Badge variant="warning">В разработке</Badge>
        </div>
        <p className="text-sm text-muted">
          Подключение почты появится позже. Сейчас аккаунт использует только юзернейм и пароль.
        </p>
        <Button variant="secondary" disabled>
          Подключить почту
        </Button>
      </Card>
    </div>
  );
}
