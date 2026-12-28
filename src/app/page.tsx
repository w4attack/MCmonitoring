import { greeting } from "@/lib/greeting";

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="text-3xl font-bold text-[#22C55E]">{greeting()}</h1>
      <p className="text-[#94A3B8]">Скоро здесь появится каталог серверов.</p>
    </main>
  );
}
