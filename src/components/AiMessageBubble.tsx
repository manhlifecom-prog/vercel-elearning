"use client";
import "katex/dist/katex.min.css";
import ReactMarkdown from "react-markdown";
import rehypeKatex from "rehype-katex";
import remarkMath from "remark-math";
import { SafeBrandImage } from "@/components/BrandedMedia";
import type { ChatMessage } from "./ThayVinhAiWorkspace";

export default function MessageBubble({ message,avatarUrl,agentName }: { message: ChatMessage;avatarUrl?:string;agentName?:string }) {
  return (
    <article className={`ai-message ${message.role}`}>
      <div className="ai-message-avatar">{message.role === "assistant" ? <SafeBrandImage src={avatarUrl} alt={agentName||"Thầy Vinh"} /> : "Con"}</div>
      <div>
        {message.role === "assistant" && message.content ? (
          <div className={`ai-message-body${message.pending ? " is-typing" : ""}`}>
            <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>
              {normalizeTutorMarkdown(message.content)}
            </ReactMarkdown>
          </div>
        ) : <p>{message.content || (message.pending ? "Thầy Vinh AI đang soạn…" : "")}</p>}
        {message.attachment?<a href={message.attachment.href} target="_blank" rel="noopener noreferrer">Mở đề: {message.attachment.title}</a>:null}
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

