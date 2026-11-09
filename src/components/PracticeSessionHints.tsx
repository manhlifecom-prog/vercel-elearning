"use client";
import { useEffect, useState } from "react";
import type { TeachingAgent } from "@/lib/teaching-agent-types";
export default function PracticeSessionHints({
  agent,
  conversationId,
  awaitingStudent,
  disabled,
}: {
  agent: TeachingAgent | null;
  conversationId: string;
  turn: number;
  awaitingStudent: boolean;
  disabled: boolean;
}) {
  const [away, setAway] = useState(""),
    [remaining, setRemaining] = useState(agent?.thinking_seconds || 0),
    [extensions, setExtensions] = useState(0),
    [deadline, setDeadline] = useState(() =>
      agent?.thinking_seconds && awaitingStudent
        ? Date.now() + agent.thinking_seconds * 1000
        : 0,
    );
  useEffect(() => {
    if (!deadline || !awaitingStudent || disabled) return;
    const tick = () => {
      const value = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setRemaining(value);
      if (value === 0) {
        setDeadline(0);
        void record(
          conversationId,
          "thinking_expired",
          agent?.thinking_seconds || 0,
        );
      }
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [
    deadline,
    awaitingStudent,
    disabled,
    conversationId,
    agent?.thinking_seconds,
  ]);
  useEffect(() => {
    if (!agent?.away_warning_seconds || !conversationId) return;
    let hiddenAt: number | null = null;
    const change = () => {
      if (document.hidden) {
        hiddenAt = Date.now();
      } else if (hiddenAt !== null) {
        const elapsed = Math.floor((Date.now() - hiddenAt) / 1000);
        hiddenAt = null;
        if (elapsed >= agent.away_warning_seconds) {
          setAway(
            agent.away_warning_text ||
              "Con hãy quay lại phần học để tiếp tục nhé.",
          );
          void record(conversationId, "away", Math.min(86400, elapsed));
        }
      }
    };
    document.addEventListener("visibilitychange", change);
    return () => document.removeEventListener("visibilitychange", change);
  }, [agent, conversationId]);
  if (!agent || !conversationId) return null;
  return (
    <div className="ai-practice-hints">
      {away ? (
        <p role="status">
          {away}{" "}
          <button type="button" onClick={() => setAway("")}>
            Đã quay lại
          </button>
        </p>
      ) : null}
      {agent.thinking_seconds > 0 && awaitingStudent && !disabled ? (
        <p role="status">
          {remaining > 0 ? (
            `Thời gian suy nghĩ: ${remaining} giây`
          ) : extensions < agent.max_extensions ? (
            <>
              Con cần thêm thời gian?{" "}
              <button
                type="button"
                onClick={() => {
                  setExtensions((v) => v + 1);
                  setRemaining(agent.extension_seconds);
                  setDeadline(Date.now() + agent.extension_seconds * 1000);
                  void record(
                    conversationId,
                    "thinking_extended",
                    agent.extension_seconds,
                  );
                }}
              >
                Thêm {agent.extension_seconds} giây
              </button>{" "}
              · Còn {agent.max_extensions - extensions} lần
            </>
          ) : (
            "Con đã dùng hết lượt gia hạn. Con có thể trả lời hoặc hỏi thầy một gợi ý."
          )}
        </p>
      ) : null}
    </div>
  );
}
async function record(conversationId: string, kind: string, seconds: number) {
  try {
    await fetch("/hoc/api/ai/practice-events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ conversationId, kind, seconds }),
      keepalive: true,
    });
  } catch {
    /* A reminder must never block learning when the connection is unavailable. */
  }
}
