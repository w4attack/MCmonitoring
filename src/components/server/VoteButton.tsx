"use client";

import { useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";

interface VoteButtonProps {
  serverId: string;
  initialVotesToday: number;
}

type Feedback = { variant: "success" | "error"; text: string } | null;

function readBody(data: unknown): Record<string, unknown> | null {
  return data && typeof data === "object" ? (data as Record<string, unknown>) : null;
}

export function VoteButton({ serverId, initialVotesToday }: VoteButtonProps) {
  const [votesToday, setVotesToday] = useState(initialVotesToday);
  const [pending, setPending] = useState(false);
  const [voted, setVoted] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>(null);

  async function handleVote() {
    setPending(true);
    setFeedback(null);

    try {
      const response = await fetch("/api/votes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ serverId }),
      });

      let body: Record<string, unknown> | null = null;
      try {
        body = readBody(await response.json());
      } catch {
        body = null;
      }
      const errorMessage = typeof body?.error === "string" ? body.error : null;

      if (response.ok) {
        const count = body?.votesToday;
        if (typeof count === "number") setVotesToday(count);
        setVoted(true);
        setFeedback({ variant: "success", text: "Спасибо! Ваш голос учтён." });
      } else if (response.status === 409) {
        setVoted(true);
        setFeedback({
          variant: "error",
          text: errorMessage ?? "Вы уже голосовали за этот сервер сегодня.",
        });
      } else {
        setFeedback({
          variant: "error",
          text: errorMessage ?? "Не удалось сохранить голос. Попробуйте позже.",
        });
      }
    } catch {
      setFeedback({
        variant: "error",
        text: "Не удалось связаться с сервером. Проверьте подключение и попробуйте ещё раз.",
      });
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted">
        Голосов сегодня:{" "}
        <span className="font-semibold text-foreground">{votesToday}</span>
      </p>
      <Button
        type="button"
        onClick={handleVote}
        disabled={pending || voted}
        variant={voted ? "secondary" : "primary"}
        className="w-full"
      >
        {pending ? "Отправляем…" : voted ? "Голос учтён" : "Голосовать"}
      </Button>
      {feedback && <Alert variant={feedback.variant}>{feedback.text}</Alert>}
    </div>
  );
}
