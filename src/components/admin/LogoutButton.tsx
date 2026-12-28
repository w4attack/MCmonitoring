"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/Button";

export function LogoutButton() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleLogout() {
    if (pending) return;
    setPending(true);
    setError(null);

    try {
      const response = await fetch("/api/admin/auth/logout", { method: "POST" });
      if (!response.ok) {
        throw new Error("logout_failed");
      }
      router.replace("/admin/login");
      router.refresh();
    } catch {
      setError("Не удалось выйти. Попробуйте ещё раз.");
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col items-start gap-1 sm:items-end">
      <Button variant="secondary" onClick={handleLogout} disabled={pending}>
        {pending ? "Выход…" : "Выйти"}
      </Button>
      {error && (
        <p role="alert" className="text-sm text-offline">
          {error}
        </p>
      )}
    </div>
  );
}
