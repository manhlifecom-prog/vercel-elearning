"use client";
import "katex/dist/katex.min.css";
import ReactMarkdown from "react-markdown";
import rehypeKatex from "rehype-katex";
import remarkMath from "remark-math";
import { SafeBrandImage } from "@/components/BrandedMedia";
import {answerChoices} from "@/lib/answer-choices";
import type { ChatMessage } from "./ThayVinhAiWorkspace";

export default function MessageBubble({ message,avatarUrl,agentName,onAnswer,disabled }: { message: ChatMessage;avatarUrl?:string;agentName?:string;onAnswer?:(answer:string)=>void;disabled?:boolean }) {
  const quiz = onAnswer && !message.pending ? answerChoices(message.content) : null;
  const ability = onAnswer && !quiz && /Cần củng cố[\s\S]*Trung bình[\s\S]*Khá[\s\S]*Giỏi[\s\S]*Chưa biết/i.test(message.content);
  const usage = message.usage || (typeof message.input_tokens === "number" && typeof message.output_tokens === "number" && message.input_tokens + message.output_tokens > 0 ? {inputTokens:message.input_tokens,outputTokens:message.output_tokens,totalTokens:message.input_tokens+message.output_tokens} : null);
  return (
    <article className={`ai-message ${message.role}`}>
      <div className="ai-message-avatar">{message.role === "assistant" ? (agentName && !avatarUrl ? <span aria-label={agentName}>AI</span> : <SafeBrandImage src={avatarUrl} alt={agentName||"Thầy Vinh"} />) : "Con"}</div>
      <div>
        {message.role === "assistant" && message.content ? (
          <div className={`ai-message-body${message.pending ? " is-typing" : ""}`}>
            {message.pending ? <p className="ai-stream-text">{message.content}</p> : <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>
              {normalizeTutorMarkdown(quiz?.body || message.content)}
            </ReactMarkdown>}
          </div>
        ) : <p>{message.content || (message.pending ? "Thầy Vinh AI đang soạn…" : "")}</p>}
        {quiz ? <fieldset className="ai-answer-choices" disabled={disabled}><legend>Chọn một đáp án</legend>{quiz.choices.map(c=><button type="button" key={c.label} onClick={()=>onAnswer?.(`Con chọn ${c.label}: ${c.text}`)}><strong>{c.label}</strong><ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>{c.text}</ReactMarkdown></button>)}</fieldset> : null}
        {ability ? <div className="ai-ability-choices">{['Cần củng cố','Trung bình','Khá','Giỏi','Chưa biết'].map(level=><button type="button" disabled={disabled} key={level} onClick={()=>onAnswer?.(`Con tự đánh giá học lực: ${level}.`)}>{level}</button>)}</div> : null}
        {message.attachment?<a href={message.attachment.href} target="_blank" rel="noopener noreferrer">Mở đề: {message.attachment.title}</a>:null}
        {message.role === "assistant" && usage ? <small className="ai-message-usage">{message.model || "GPT-6 Luna"} · Token vào: {usage.inputTokens.toLocaleString("vi-VN")} · ra: {usage.outputTokens.toLocaleString("vi-VN")} · tổng: {usage.totalTokens.toLocaleString("vi-VN")}</small> : null}
        {message.elapsedMs ? <small className="ai-message-usage">Phản hồi trong {(message.elapsedMs/1000).toLocaleString("vi-VN",{maximumFractionDigits:1})} giây</small> : null}
        {message.citations?.length ? <small>Nguồn: {message.citations.map((item) => item.title).filter(Boolean).join(", ")}</small> : null}
      </div>
    </article>
  );
}

function normalizeTutorMarkdown(value: string) {
  return value
    .replace(/\\\[\s*([\s\S]*?)\s*\\\]/g, "\n$$\n$1\n$$\n")
    .replace(/\\\(/g, "$")
    .replace(/\\\)/g, "$");
}

