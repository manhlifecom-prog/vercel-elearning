"use client";
import "katex/dist/katex.min.css";
import { memo, type ReactNode } from "react";
import ReactMarkdown from "react-markdown";
import rehypeKatex from "rehype-katex";
import remarkMath from "remark-math";
import TeacherAvatar from "./TeacherAvatar";
import { TVT_APPROVED_PORTRAIT } from "./BrandedMedia";
import {answerChoices} from "@/lib/answer-choices";
import type { ChatMessage } from "./ThayVinhAiWorkspace";

function MessageBubble({ message,avatarUrl,agentName,onAnswer,disabled }: { message: ChatMessage;avatarUrl?:string;agentName?:string;onAnswer?:(answer:string)=>void;disabled?:boolean }) {
  const quiz = onAnswer && !message.pending ? answerChoices(message.content) : null;
  const ability = onAnswer && !quiz && /Cần củng cố[\s\S]*Trung bình[\s\S]*Khá[\s\S]*Giỏi[\s\S]*Chưa biết/i.test(message.content);
  return (
    <article className={`ai-message ${message.role}`}>
      <div className="ai-message-avatar">{message.role === "assistant" ? <TeacherAvatar agent={{name:agentName||"Thầy Vinh",avatar_url:avatarUrl||(!agentName?TVT_APPROVED_PORTRAIT:undefined)}}/> : "Con"}</div>
      <div>
        {message.role === "assistant" ? <span className="ai-message-name">{agentName || "Thầy Vinh AI"}</span> : null}
        {message.role === "assistant" && message.content ? (
          <div className={`ai-message-body${message.pending ? " is-typing" : ""}`}>
            {message.pending ? <p className="ai-stream-text">{message.content}</p> : <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]} components={markdownComponents}>
              {normalizeTutorMarkdown(quiz?.body || message.content)}
            </ReactMarkdown>}
          </div>
        ) : <p>{message.content || (message.pending ? "Thầy Vinh AI đang soạn…" : "")}</p>}
        {quiz ? <fieldset className="ai-answer-choices" disabled={disabled}><legend>Chọn một đáp án</legend>{quiz.choices.map(c=><button type="button" key={c.label} onClick={()=>onAnswer?.(`Con chọn ${c.label}: ${c.text}`)}><strong>{c.label}</strong><ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>{c.text}</ReactMarkdown></button>)}</fieldset> : null}
        {ability ? <div className="ai-ability-choices">{['Cần củng cố','Trung bình','Khá','Giỏi','Chưa biết'].map(level=><button type="button" disabled={disabled} key={level} onClick={()=>onAnswer?.(`Con tự đánh giá học lực: ${level}.`)}>{level}</button>)}</div> : null}
        {message.attachment?<a href={message.attachment.href} target="_blank" rel="noopener noreferrer">Mở đề: {message.attachment.title}</a>:null}
        {message.citations?.length ? <small>Nguồn: {message.citations.map((item) => item.title).filter(Boolean).join(", ")}</small> : null}
      </div>
    </article>
  );
}

// "**Bước n…**" mở đầu đoạn thành dòng mở đoạn riêng (QA cải thiện 7).
const STEP_LEAD = /^\s*Bước\s*\d+/u;
function textOf(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  return "";
}
const markdownComponents = {
  strong: ({ children }: { children?: ReactNode }) => <strong className={STEP_LEAD.test(textOf(children)) ? "ai-step-lead" : undefined}>{children}</strong>,
};

function normalizeTutorMarkdown(value: string) {
  return value
    // $$…$$ cùng một dòng: remark-math coi là inline, tách thành khối display riêng.
    .replace(/^[ \t]*\$\$([^\n$]+?)\$\$[ \t]*$/gmu, "$$$$\n$1\n$$$$")
    .replace(/\\\[\s*([\s\S]*?)\s*\\\]/g, "\n$$\n$1\n$$\n")
    .replace(/\\\(/g, "$")
    .replace(/\\\)/g, "$");
}


export default memo(MessageBubble);
