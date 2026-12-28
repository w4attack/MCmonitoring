import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { buttonClasses } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";

export default function HomePage() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
      <Card className="flex flex-col items-start gap-4 p-6 sm:p-8">
        <Badge variant="info">Скоро каталог серверов</Badge>
        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-4xl">
          Мониторинг Minecraft-серверов
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-muted sm:text-base">
          Каталог Java и Bedrock серверов с онлайн-статусом, историей аптайма и графиками онлайна.
          Каталог появится на следующем шаге разработки.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link href="/styleguide" className={buttonClasses()}>
            Посмотреть дизайн-систему
          </Link>
          <Link href="/add" className={buttonClasses({ variant: "secondary" })}>
            Добавить сервер
          </Link>
        </div>
      </Card>
    </div>
  );
}
