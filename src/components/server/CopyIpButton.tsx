"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";

function fallbackCopy(text: string): void {
  const element = document.createElement("textarea");
  element.value = text;
  element.setAttribute("readonly", "");
  element.style.position = "fixed";
  element.style.top = "0";
  element.style.left = "0";
  element.style.opacity = "0";
  document.body.appendChild(element);
  try {
    element.select();
    if (!document.execCommand("copy")) throw new Error("Copy command failed");
  } finally {
    document.body.removeChild(element);
  }
}

async function copyText(text: string): Promise<void> {
  if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
    try {
      await navigator.clipboard.writeText(text);
      return;
    } catch {
      // fall through to legacy copy
    }
  }
  fallbackCopy(text);
}

export function CopyIpButton({ address }: { address: string }) {
  const [state, setState] = useState<"idle" | "copied" | "error">("idle");

  async function handleCopy() {
    try {
      await copyText(address);
      setState("copied");
    } catch {
      setState("error");
    }
  }

  return (
    <div className="space-y-2">
      <code className="block break-all rounded-xl border border-border bg-background px-3 py-2.5 font-mono text-sm text-secondary">
        {address}
      </code>
      <Button type="button" variant="secondary" onClick={handleCopy} className="w-full">
        {state === "copied" ? "Скопировано" : "Скопировать IP"}
      </Button>
      <p
        aria-live="polite"
        className={cn(
          "min-h-5 text-xs",
          state === "error" ? "text-offline" : "text-primary",
        )}
      >
        {state === "copied" && "Адрес скопирован в буфер обмена."}
        {state === "error" && "Не удалось скопировать. Скопируйте адрес вручную."}
      </p>
    </div>
  );
}
