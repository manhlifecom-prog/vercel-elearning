"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import {
  BotMessageSquare,
  BookOpenCheck,
  CircleAlert,
  LoaderCircle,
  MessageSquarePlus,
  Send,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { SafeBrandImage } from "@/components/BrandedMedia";

import TeachingAgentPicker from './TeachingAgentPicker';
import PracticeSessionHints from './PracticeSessionHints';
import type {TeachingAgent} from '@/lib/teaching-agent-types';

const loadMessageBubble = () => import("./AiMessageBubble");
const MessageBubble = dynamic(loadMessageBubble, { loading: () => <p className="ai-history-loading" role="status">Đang hiển thị tin nhắn…</p> });

const API_BASE = "/hoc/api/ai";

type Conversation = {
  id: string;
  title: string;
  course_id: string;
  answer_mode: "guided" | "direct";
  last_message_at: string;
  current_grade?: number | null;
  teaching_agent_id?: string | null;
  practice_document_id?: string | null;
};

export type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  citations?: Array<{ title?: string }>;
  pending?: boolean;
};

type Bootstrap = {
  profile: { currentGrade: number | null; mathLevel?: string | null };
  eligibility: { enabled: boolean; reason: string | null };
  enrollments: Array<{ courseId: string; accessExpiresAt?: string | null }>;
  wallet: { available_credits?: number };
  billing?: { unlimited?: boolean; model?: string };
  conversations: Conversation[];
  retention: { messagesDays: number; originalAttachmentsDays: number };
};

export function ThayVinhAiWorkspace({ studentName, initialGrade }: { studentName: string; initialGrade: number | null }) {
  const [bootstrap, setBootstrap] = useState<Bootstrap | null>(null);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [question, setQuestion] = useState("");
  const [answerMode, setAnswerMode] = useState<"guided" | "direct">("guided");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [grade, setGrade] = useState(initialGrade ? String(initialGrade) : "");
  const [mathLevel, setMathLevel] = useState("");
  const [savingGrade, setSavingGrade] = useState(false);
  const [gradeNotice, setGradeNotice] = useState("");
  const chatEndRef = useRef<HTMLDivElement>(null);
  const messagesRef = useRef<HTMLDivElement>(null);
  const followMessagesRef = useRef(true);
  const historyRequestRef = useRef<AbortController | null>(null);
  const [openingConversation, setOpeningConversation] = useState(false);

  const [teachingAgentId, setTeachingAgentId] = useState('');
  const [practiceDocumentId, setPracticeDocumentId] = useState('');
  const [teachingAgent, setTeachingAgent] = useState<TeachingAgent | null>(null);
  const [usageRevision, setUsageRevision] = useState(0);
  const handleAgentChange = useCallback((agent: TeachingAgent | null) => setTeachingAgent(agent), []);

  async function refreshBootstrap() {
    const next = await fetchBootstrap();
    setError("");
    setBootstrap(next);
    setGrade(next.profile.currentGrade ? String(next.profile.currentGrade) : "");
    setMathLevel(next.profile.mathLevel || "");
    setConversations(next.conversations || []);
  }

  useEffect(() => {
    let active = true;
    fetchBootstrap()
      .then((next) => {
        if (!active) return;
        setBootstrap(next);
        setGrade(next.profile.currentGrade ? String(next.profile.currentGrade) : "");
        setMathLevel(next.profile.mathLevel || "");
        setConversations(next.conversations || []);
      })
      .catch((reason) => { if (active) setError(messageOf(reason)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (followMessagesRef.current && messagesRef.current) {
      messagesRef.current.scrollTop = messagesRef.current.scrollHeight;
    }
  }, [messages]);

  async function openConversation(conversation: Conversation) {
    historyRequestRef.current?.abort();
    const controller = new AbortController();
    historyRequestRef.current = controller;
    setOpeningConversation(true);
    setError("");
    try {
      const response = await fetch(`${API_BASE}/conversations/${conversation.id}`, { cache: "no-store", signal: controller.signal });
      const payload = await readJson(response);
      if (controller.signal.aborted) return;
      if (!response.ok) throw new Error(payload.error || "Không thể tải cuộc trò chuyện.");
      setActiveId(conversation.id);
      setTeachingAgentId(conversation.teaching_agent_id || "");
      setPracticeDocumentId(conversation.practice_document_id || "");
      setAnswerMode(conversation.answer_mode || "guided");
      followMessagesRef.current = true;
      setMessages(Array.isArray(payload.messages) ? payload.messages as ChatMessage[] : []);
    } catch (reason) {
      if (!controller.signal.aborted) setError(messageOf(reason));
    } finally {
      if (!controller.signal.aborted) setOpeningConversation(false);
    }
  }

  function startConversation() {
    historyRequestRef.current?.abort();
    setOpeningConversation(false);
    followMessagesRef.current = true;
    setActiveId("");
    setMessages([]);
    setQuestion("");
    setError("");
  }

  async function saveGrade(event: FormEvent) {
    event.preventDefault();
    if (!grade || savingGrade || sending) return;
    setSavingGrade(true);
    setGradeNotice("");
    try {
      const response = await fetch(`${API_BASE}/profile`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ currentGrade: Number(grade), mathLevel: mathLevel || null }) });
      const payload = await readJson(response);
      if (!response.ok) throw new Error(payload.error || "Chưa lưu được khối lớp.");
      startConversation();
      await refreshBootstrap();
      setGradeNotice(`Đã lưu lớp ${grade} và học lực. AI sẽ điều chỉnh theo bài con làm.`);
    } catch (reason) { setGradeNotice(messageOf(reason)); }
    finally { setSavingGrade(false); }
  }

  async function ensureConversation() {
    if (activeId) return activeId;
    const courseId = bootstrap?.enrollments.find(item => item.courseId === `course_grade_${bootstrap.profile.currentGrade}`)?.courseId || "tvt-free-secret-gifts";
    const response = await fetch(`${API_BASE}/conversations`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ courseId, answerMode, teachingAgentId: teachingAgentId || null, practiceDocumentId: practiceDocumentId || null, title: question.slice(0, 70) || "Hỏi Thầy Vinh AI" }),
    });
    const payload = await readJson(response);
    if (!response.ok) throw new Error(payload.error || "Không thể tạo cuộc trò chuyện.");
    const conversation = payload.conversation as Conversation;
    setActiveId(conversation.id);
    setConversations((current) => [conversation, ...current]);
    return conversation.id;
  }

  async function sendQuestion(event: FormEvent) {
    event.preventDefault();
    const content = question.trim();
    if (!content || sending || openingConversation || !bootstrap?.eligibility.enabled) return;
    followMessagesRef.current = true;
    setSending(true);
    setError("");
    setQuestion("");
    const userMessage: ChatMessage = { id: `user-${crypto.randomUUID()}`, role: "user", content };
    const assistantId = `assistant-${crypto.randomUUID()}`;
    setMessages((current) => [...current, userMessage, { id: assistantId, role: "assistant", content: "", pending: true }]);

    try {
      const conversationId = await ensureConversation();
      const response = await fetch(`${API_BASE}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
        body: JSON.stringify({
          conversationId,
          content,
          answerMode,
          idempotencyKey: `portal:${crypto.randomUUID()}`,
        }),
      });
      if (!response.ok) {
        const payload = await readJson(response);
        throw new Error(payload.error || "Thầy Vinh AI chưa thể trả lời lúc này.");
      }
      await consumeAnswerStream(response, (delta) => {
        setMessages((current) => current.map((message) => (
          message.id === assistantId
            ? { ...message, content: message.content + delta, pending: true }
            : message
        )));
      }, (citations) => {
        setMessages((current) => current.map((message) => (
          message.id === assistantId ? { ...message, citations, pending: false } : message
        )));
      });
    } catch (reason) {
      setError(messageOf(reason));
      setQuestion(content);
      setMessages((current) => current.filter((message) => (
        message.id !== assistantId && message.id !== userMessage.id
      )));
    } finally {
      setSending(false);
      setUsageRevision(value => value + 1);
    }
  }

  const gradeConversations = conversations.filter(conversation => (!bootstrap?.profile.currentGrade || conversation.current_grade == null || conversation.current_grade === bootstrap.profile.currentGrade) && (conversation.teaching_agent_id || "") === teachingAgentId);

  const eligibilityMessage = bootstrap && !bootstrap.eligibility.enabled
    ? "Tài khoản đang chờ hỗ trợ kích hoạt AI. Vui lòng liên hệ thầy cô."
    : "";

  return (
    <main className="ai-page">
      <header className="ai-page-header">
        <div>
          <div className="ai-title-line"><BotMessageSquare size={25} /><h1>Thầy Vinh AI</h1></div>
          <p>Hỏi bài theo khối lớp · Luyện tập nhỉnh hơn mức con đã làm được một bước.</p>
        </div>
        <div className="ai-credit-chip" aria-label={teachingAgentId ? "Hạn mức theo giáo án" : "Chat AI không giới hạn"}>
          <Sparkles size={18} />
          <strong>{teachingAgentId ? "AI" : "∞"}</strong>
          <span>{teachingAgentId ? "Theo cấu hình giáo án" : "Chat không giới hạn"}</span>
        </div>
      </header>

      <section className="ai-grade-picker" aria-label="Chọn khối lớp học Toán">
        <form onSubmit={saveGrade}>
          <label htmlFor="ai-current-grade">Khối lớp</label>
          <select id="ai-current-grade" value={grade} onChange={event => setGrade(event.target.value)} disabled={savingGrade || sending} required>
            <option value="">Chọn khối lớp</option>
            {Array.from({ length: 12 }, (_, index) => index + 1).map(value => <option key={value} value={value}>Lớp {value}</option>)}
          </select>
          <label htmlFor="ai-math-level">Học lực</label>
          <select id="ai-math-level" value={mathLevel} onChange={event => setMathLevel(event.target.value)} disabled={savingGrade || sending}>
            <option value="">Chưa rõ · AI sẽ hỏi con</option><option value="foundation">Cần củng cố</option><option value="average">Trung bình</option><option value="good">Khá</option><option value="advanced">Giỏi</option>
          </select>
          <button type="submit" disabled={!grade || savingGrade || sending || loading || (grade === String(bootstrap?.profile.currentGrade ?? "") && mathLevel === (bootstrap?.profile.mathLevel || ""))}>{savingGrade ? "Đang lưu…" : "Lưu lựa chọn"}</button>
          {gradeNotice ? <span role="status">{gradeNotice}</span> : null}
        </form>
      </section>
      <TeachingAgentPicker agentId={teachingAgentId} documentId={practiceDocumentId} conversationId={activeId} disabled={sending || openingConversation} usageRevision={usageRevision} onAgentChange={handleAgentChange} onSelect={(agentId, documentId) => { startConversation(); setTeachingAgentId(agentId); setPracticeDocumentId(documentId); }} />
        <div className="ai-workspace">
          <aside className="ai-conversation-rail">
            <button className="ai-new-chat" type="button" disabled={sending} onClick={startConversation}><MessageSquarePlus size={18} /> Cuộc trò chuyện mới</button>
            <div className="ai-rail-label">Gần đây</div>
            {loading ? <p className="ai-history-loading" role="status">Đang tải lịch sử…</p> : null}
            <div className="ai-conversation-list">
              {gradeConversations.length ? gradeConversations.map((conversation) => (
                <button className={activeId === conversation.id ? "is-active" : ""} key={conversation.id} type="button" disabled={sending} onClick={() => openConversation(conversation)}>
                  <span>{conversation.title}</span><small>{formatDate(conversation.last_message_at)}</small>
                </button>
              )) : <p>Chưa có cuộc trò chuyện nào.</p>}
            </div>
            <div className="ai-privacy-note"><ShieldCheck size={17} /><span>Lịch sử chat được bảo vệ và tự xóa theo chính sách lưu trữ.</span></div>
          </aside>

          <section className="ai-chat-panel" aria-label="Trò chuyện với Thầy Vinh AI">
            <div className="ai-chat-toolbar">
              <div><Sparkles size={17} /><strong>Xin chào {firstName(studentName)}</strong></div>
              <label>Kiểu trả lời
                <select value={answerMode} onChange={(event) => setAnswerMode(event.target.value as "guided" | "direct")} disabled={sending}>
                  <option value="guided">Gợi mở từng bước</option>
                  <option value="direct">Giải thích trực tiếp</option>
                </select>
              </label>
            </div>

            <div className="ai-messages" ref={messagesRef} aria-live="polite" aria-busy={openingConversation} onScroll={() => { const panel = messagesRef.current; if (panel) followMessagesRef.current = panel.scrollHeight - panel.scrollTop - panel.clientHeight < 100; }}>
              {openingConversation ? <p className="ai-history-loading" role="status">Đang mở cuộc trò chuyện…</p> : null}
              {messages.length ? messages.map((message) => message.pending && !message.content ? <article className="ai-message assistant" key={message.id}><div className="ai-message-avatar">AI</div><div className="ai-typing" role="status"><span>Thầy Vinh AI đang soạn</span><i aria-hidden="true"><b /><b /><b /></i></div></article> : <MessageBubble message={message} key={message.id} />) : (
                <div className="ai-welcome">
                  <div className="ai-orb"><SafeBrandImage src={undefined} alt="Thầy Vinh" /></div>
                  <h2>{teachingAgent ? teachingAgent.name : mathLevel ? "Hôm nay con muốn hiểu bài nào?" : "Con thấy môn Toán của mình ở mức nào?"}</h2>
                  <p>{mathLevel ? "Con hãy gửi đề bài hoặc nói phần đang vướng. Thầy Vinh AI sẽ gợi mở để con tự tìm ra cách làm." : "Cần củng cố, trung bình, khá hay giỏi? Nếu chưa biết, con cứ nói để thầy hỏi từng câu ngắn rồi chọn bài phù hợp."}</p>
                  <div className="ai-suggestions">
                    {(mathLevel ? ["Giúp con hiểu bài đang học", "Giao cho con một bài luyện tập theo mức con làm được", "Chấm và nhận xét bài làm của con"] : ["Con chưa biết học lực, thầy hỏi con vài câu nhé", "Giúp con hiểu bài đang học"]).map((item) => (
                      <button type="button" key={item} onClick={() => setQuestion(item)}><BookOpenCheck size={16} /> {item}</button>
                    ))}
                  </div>
                </div>
              )}
              <div ref={chatEndRef} />
            </div>

            <div>{error || eligibilityMessage ? <div className="ai-inline-error" role="alert"><CircleAlert size={17} /> {error || eligibilityMessage}{!bootstrap && !loading ? <button type="button" onClick={() => { setLoading(true); refreshBootstrap().catch(reason => setError(messageOf(reason))).finally(() => setLoading(false)); }}>Thử lại</button> : null}</div> : null}</div>
            <PracticeSessionHints key={`${teachingAgentId}:${activeId}:${usageRevision}:${messages.at(-1)?.pending ? "waiting" : "ready"}`} agent={teachingAgent} conversationId={activeId} turn={usageRevision} awaitingStudent={Boolean(messages.at(-1)?.role === 'assistant' && !messages.at(-1)?.pending)} disabled={sending || openingConversation} />
            <form className="ai-composer" onSubmit={sendQuestion}>
              <textarea onFocus={() => { void loadMessageBubble(); }} aria-label="Câu hỏi cho Thầy Vinh AI" placeholder="Nhập câu hỏi hoặc phần con chưa hiểu…" value={question} onChange={(event) => setQuestion(event.target.value)} maxLength={6000} rows={2} disabled={sending || openingConversation} onKeyDown={event => { if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); event.currentTarget.form?.requestSubmit(); } }} />
              <button type="submit" aria-label="Gửi câu hỏi" disabled={!question.trim() || sending || openingConversation || loading || !bootstrap?.eligibility.enabled}>{sending ? <LoaderCircle className="spin" size={20} /> : <Send size={20} />}</button>
              <p>AI có thể nhầm. Con hãy đối chiếu học liệu và hỏi người lớn khi cần.</p>
            </form>
          </section>
        </div>
    </main>
  );
}

async function consumeAnswerStream(
  response: Response,
  onDelta: (delta: string) => void | Promise<void>,
  onDone: (citations: Array<{ title?: string }>) => void,
) {
  if (!response.body) throw new Error("Phản hồi AI không có dữ liệu.");
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  while (true) {
    const { value, done } = await reader.read();
    buffer += decoder.decode(value || new Uint8Array(), { stream: !done });
    const frames = buffer.split("\n\n");
    buffer = frames.pop() || "";
    for (const frame of frames) {
      const event = frame.match(/^event:\s*(.+)$/m)?.[1];
      const raw = frame.match(/^data:\s*(.+)$/m)?.[1];
      if (!raw) continue;
      const payload = JSON.parse(raw);
      if (event === "delta") await onDelta(String(payload.delta || ""));
      if (event === "done") onDone(Array.isArray(payload.citations) ? payload.citations : []);
    }
    if (done) break;
  }
}

async function readJson(response: Response) {
  return response.json().catch(() => ({})) as Promise<Record<string, unknown> & { error?: string }>;
}

async function fetchBootstrap() {
  const response = await fetch(`${API_BASE}/bootstrap`, { cache: "no-store" });
  const payload = await readJson(response);
  if (!response.ok) throw new Error(payload.error || "Không thể mở Thầy Vinh AI.");
  return payload as unknown as Bootstrap;
}

function messageOf(reason: unknown) {
  return reason instanceof Error ? reason.message : "Có lỗi khi kết nối Thầy Vinh AI.";
}

function firstName(value: string) {
  const parts = value.trim().split(/\s+/).filter(Boolean);
  return parts.at(-1) || "con";
}

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Gần đây" : new Intl.DateTimeFormat("vi-VN", { day: "2-digit", month: "2-digit" }).format(date);
}
