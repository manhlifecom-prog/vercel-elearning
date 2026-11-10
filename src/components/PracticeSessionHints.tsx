"use client";
import { useEffect, useRef, useState } from "react";
import {remainingPracticeSeconds} from "@/lib/answer-choices";
import type { TeachingAgent } from "@/lib/teaching-agent-types";
export type PracticeNotice = {
  conversationId: string;
  kind: "away" | "thinking_expired";
  seconds: number;
  content: string;
  eventKey: string;
};
export default function PracticeSessionHints({
  agent,
  practiceDocumentId,
  startedAt,
  conversationId,
  turn,
  awaitingStudent,
  disabled,
  onNotice,
}: {
  agent: TeachingAgent | null;
  practiceDocumentId: string;
  startedAt: string;
  conversationId: string;
  turn: number;
  awaitingStudent: boolean;
  disabled: boolean;
  onNotice: (notice: PracticeNotice) => void;
}) {
  const [remaining, setRemaining] = useState(agent?.thinking_seconds || 0);
  const bank = useRef(agent?.thinking_seconds || 0),
    deadline = useRef(0),
    lastTurn = useRef(0);
  useEffect(() => {
    if (
      Boolean(practiceDocumentId) ||
      !agent?.thinking_enabled ||
      !agent.thinking_seconds ||
      !conversationId ||
      !awaitingStudent ||
      disabled
    )
      return;
    if (turn !== lastTurn.current) {
      bank.current =
        lastTurn.current === 0
          ? agent.thinking_seconds
          : bank.current + agent.extension_seconds;
      lastTurn.current = turn;
    }
    deadline.current = Date.now() + bank.current * 1000;
    const timer = setInterval(() => {
      let next = Math.max(0, Math.ceil((deadline.current - Date.now()) / 1000));
      if (next === 0) {
        onNotice({
          conversationId,
          kind: "thinking_expired",
          seconds: bank.current,
          content: agent.thinking_expired_text,
          eventKey: `event:${crypto.randomUUID()}`,
        });
        next = agent.extension_seconds;
        bank.current = next;
        deadline.current = Date.now() + next * 1000;
      }
      setRemaining(next);
    }, 250);
    return () => {
      clearInterval(timer);
      bank.current = Math.max(
        0,
        Math.ceil((deadline.current - Date.now()) / 1000),
      );
      deadline.current = 0;
    };
  }, [agent, conversationId, turn, awaitingStudent, disabled, onNotice, practiceDocumentId]);
  useEffect(() => {
    if (!agent?.away_enabled || !conversationId || !practiceDocumentId) return;
    let hiddenAt: number | null = null,
      timeout: ReturnType<typeof setTimeout> | null = null,
      warned = false;
    const warn = () => {
      if (hiddenAt === null || warned) return;
      warned = true;
      onNotice({
        conversationId,
        kind: "away",
        seconds: Math.min(86400, Math.floor((Date.now() - hiddenAt) / 1000)),
        content: agent.away_warning_text,
        eventKey: `event:${crypto.randomUUID()}`,
      });
    };
    const leave = () => {
      if (hiddenAt !== null || (agent.practice_seconds > 0 && startedAt && remainingPracticeSeconds(startedAt,agent.practice_seconds) === 0)) return;
      hiddenAt = Date.now();
      warned = false;
      timeout = setTimeout(warn, agent.away_warning_seconds * 1000);
    };
    const back = () => {
      if (
        hiddenAt !== null &&
        Date.now() - hiddenAt >= agent.away_warning_seconds * 1000
      )
        warn();
      if (timeout) clearTimeout(timeout);
      timeout = null;
      hiddenAt = null;
      warned = false;
    };
    const beforeUnload = (event: BeforeUnloadEvent) => {if(agent.practice_seconds > 0 && startedAt && remainingPracticeSeconds(startedAt,agent.practice_seconds) === 0)return;event.preventDefault(); event.returnValue = "";};
    const visibility = () => {
      if (document.hidden) leave();
      else back();
    };
    window.addEventListener("beforeunload", beforeUnload);
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("blur", leave);
    window.addEventListener("focus", back);
    return () => {
      if (timeout) clearTimeout(timeout);
      window.removeEventListener("beforeunload", beforeUnload);
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("blur", leave);
      window.removeEventListener("focus", back);
    };
  }, [agent, conversationId, onNotice, practiceDocumentId, startedAt]);
  if (practiceDocumentId && agent && conversationId && startedAt && agent.practice_seconds > 0) return <PracticeDeadline key={conversationId} seconds={agent.practice_seconds} startedAt={startedAt} />;
  if (
    !agent?.thinking_enabled ||
    !conversationId ||
    !awaitingStudent ||
    disabled
  )
    return null;
  return (
    <div className="ai-practice-hints">
      <p role="timer" aria-live="off">
        Thời gian suy nghĩ: {remaining} giây
      </p>
    </div>
  );
}

function PracticeDeadline({startedAt,seconds}:{startedAt:string;seconds:number}) {
  const [remaining,setRemaining]=useState(()=>remainingPracticeSeconds(startedAt,seconds));
  useEffect(()=>{const tick=()=>setRemaining(remainingPracticeSeconds(startedAt,seconds));const timer=setInterval(tick,1000);return()=>clearInterval(timer);},[startedAt,seconds]);
  return <div className={`ai-practice-clock${remaining===0?' is-expired':''}`}><span role="timer" aria-live="off">Thời gian làm bài <strong>{Math.floor(remaining/60).toString().padStart(2,'0')}:{(remaining%60).toString().padStart(2,'0')}</strong></span>{remaining===0?<span role="alert">Hết thời gian luyện bài. Con có thể hỏi AI để chữa bài.</span>:<small>Rời màn hình sẽ được nhắc nhở · Đồng hồ vẫn chạy</small>}</div>;
}
