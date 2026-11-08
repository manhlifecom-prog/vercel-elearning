"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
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

const MessageBubble = dynamic(() => import("./AiMessageBubble"));

const API_BASE = "/hoc/api/ai";

type Conversation = {
  id: string;
  title: string;
  course_id: string;
  answer_mode: "guided" | "direct";
  last_message_at: string;
  current_grade?: number | null;
};

export type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  citations?: Array<{ title?: string }>;
  pending?: boolean;
};

type Bootstrap = {
  profile: { currentGrade: number | null };
  eligibility: { enabled: boolean; reason: string | null };
  enrollments: Array<{ courseId: string; accessExpiresAt?: string | null }>;
  wallet: { available_credits?: number };
  billing?: { unlimited?: boolean; model?: string };
  conversations: Conversation[];
  retention: { messagesDays: number; originalAttachmentsDays: number };
};

const ELIGIBILITY_COPY: Record<string, { title: string; body: string }> = {
  paid_enrollment_required: {
    title: "Cần một khóa học trả phí còn hiệu lực",
    body: "Thầy Vinh AI sử dụng đúng học liệu thuộc khóa con đang học. Phụ huynh có thể kiểm tra quyền học hoặc liên hệ hỗ trợ.",
  },
  grade_required: {
    title: "Chưa có thông tin khối lớp",
    body: "Vui lòng cập nhật khối lớp trong hồ sơ học sinh để AI chọn đúng mức độ và học liệu.",
  },
  birth_date_required: {
    title: "Cần bổ sung ngày sinh",
    body: "Thông tin độ tuổi giúp hệ thống áp dụng đúng cơ chế an toàn cho học sinh.",
  },
  guardian_verification_required: {
    title: "Đang chờ phụ huynh xác minh",
    body: "Học sinh dưới 18 tuổi cần phụ huynh đồng ý và xác minh email, Zalo trước khi trò chuyện.",
  },
  zdr_approval_required: {
    title: "Tài khoản đang chờ phê duyệt an toàn",
    body: "AI cho học sinh dưới 13 tuổi chỉ được mở khi chế độ bảo vệ dữ liệu nâng cao đã sẵn sàng.",
  },
};

export function ThayVinhAiWorkspace({ studentName }: { studentName: string }) {
  const [bootstrap, setBootstrap] = useState<Bootstrap | null>(null);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [question, setQuestion] = useState("");
  const [answerMode, setAnswerMode] = useState<"guided" | "direct">("guided");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [grade, setGrade] = useState("");
  const [savingGrade, setSavingGrade] = useState(false);
  const [gradeNotice, setGradeNotice] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [savingBirthDate, setSavingBirthDate] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  async function refreshBootstrap() {
    const next = await fetchBootstrap();
    setError("");
    setBootstrap(next);
    setGrade(next.profile.currentGrade ? String(next.profile.currentGrade) : "");
    setConversations(next.conversations || []);
  }

  useEffect(() => {
    let active = true;
    fetchBootstrap()
      .then((next) => {
        if (!active) return;
        setBootstrap(next);
    setGrade(next.profile.currentGrade ? String(next.profile.currentGrade) : "");
        setConversations(next.conversations || []);
      })
      .catch((reason) => { if (active) setError(messageOf(reason)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [messages]);

  async function openConversation(conversation: Conversation) {
    setActiveId(conversation.id);
    setAnswerMode(conversation.answer_mode || "guided");
    setMessages([]);
    setError("");
    const response = await fetch(`${API_BASE}/conversations/${conversation.id}`, { cache: "no-store" });
    const payload = await readJson(response);
    if (!response.ok) {
      setError(payload.error || "Không thể tải cuộc trò chuyện.");
      return;
    }
    setMessages(Array.isArray(payload.messages) ? payload.messages as ChatMessage[] : []);
  }

  function startConversation() {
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
      const response = await fetch(`${API_BASE}/profile`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ currentGrade: Number(grade) }) });
      const payload = await readJson(response);
      if (!response.ok) throw new Error(payload.error || "Chưa lưu được khối lớp.");
      startConversation();
      await refreshBootstrap();
      setGradeNotice(`Đã chọn lớp ${grade}. AI sẽ chọn bài theo lớp và cách con làm bài.`);
    } catch (reason) { setGradeNotice(messageOf(reason)); }
    finally { setSavingGrade(false); }
  }

  async function saveBirthDate(event: FormEvent) {
    event.preventDefault();
    if (!dateOfBirth || savingBirthDate) return;
    setSavingBirthDate(true);
    setError("");
    try {
      const response = await fetch(`${API_BASE}/consent`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dateOfBirth }),
      });
      const payload = await readJson(response);
      if (!response.ok) throw new Error(payload.error || "Không thể lưu ngày sinh.");
      await refreshBootstrap();
    } catch (reason) {
      setError(messageOf(reason));
    } finally {
      setSavingBirthDate(false);
    }
  }

  async function ensureConversation() {
    if (activeId) return activeId;
    const courseId = bootstrap?.enrollments.find(item => item.courseId === `course_grade_${bootstrap.profile.currentGrade}`)?.courseId || "tvt-free-secret-gifts";
    const response = await fetch(`${API_BASE}/conversations`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ courseId, answerMode, title: question.slice(0, 70) || "Hỏi Thầy Vinh AI" }),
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
    if (!content || sending || !bootstrap?.eligibility.enabled) return;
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
      await refreshBootstrap();
    } catch (reason) {
      setError(messageOf(reason));
      setQuestion(content);
      setMessages((current) => current.filter((message) => (
        message.id !== assistantId && message.id !== userMessage.id
      )));
    } finally {
      setSending(false);
    }
  }

  const gradeConversations = conversations.filter(conversation => !bootstrap?.profile.currentGrade || conversation.current_grade == null || conversation.current_grade === bootstrap.profile.currentGrade);

  const eligibility = bootstrap?.eligibility.reason
    ? ELIGIBILITY_COPY[bootstrap.eligibility.reason] || {
      title: "Tài khoản chưa sẵn sàng",
      body: "Vui lòng liên hệ hỗ trợ để kiểm tra quyền sử dụng Thầy Vinh AI.",
    }
    : null;

  return (
    <main className="ai-page">
      <header className="ai-page-header">
        <div>
          <div className="ai-title-line"><BotMessageSquare size={25} /><h1>Thầy Vinh AI</h1></div>
          <p>Hỏi bài theo khối lớp · Luyện tập nhỉnh hơn mức con đã làm được một bước.</p>
        </div>
        <div className="ai-credit-chip" aria-label="Chat AI không giới hạn">
          <Sparkles size={18} />
          <strong>∞</strong>
          <span>Chat không giới hạn</span>
        </div>
      </header>

      {bootstrap ? <section className="ai-grade-picker" aria-label="Chọn khối lớp học Toán"><form onSubmit={saveGrade}><label htmlFor="ai-current-grade">Con đang học lớp mấy?</label><select id="ai-current-grade" value={grade} onChange={event => setGrade(event.target.value)} disabled={savingGrade || sending} required><option value="">Chọn khối lớp</option>{Array.from({ length: 12 }, (_, index) => index + 1).map(value => <option key={value} value={value}>Lớp {value}</option>)}</select><button type="submit" disabled={!grade || savingGrade || sending}>{savingGrade ? "Đang lưu…" : "Chọn lớp này"}</button></form>{gradeNotice ? <p role="status">{gradeNotice}</p> : <p>AI sẽ theo lớp đã chọn, rồi điều chỉnh độ khó từ bài con làm.</p>}</section> : null}
      {loading ? (
        <div className="ai-loading"><LoaderCircle className="spin" size={24} /> Đang mở không gian học cùng AI…</div>
      ) : error && !bootstrap ? (
        <section className="ai-gate ai-gate-error"><CircleAlert size={27} /><div><h2>Chưa thể mở Thầy Vinh AI</h2><p>{error}</p><button type="button" onClick={() => { setLoading(true); refreshBootstrap().catch((reason) => setError(messageOf(reason))).finally(() => setLoading(false)); }}>Thử lại</button></div></section>
      ) : eligibility ? (
        <section className="ai-gate">
          <ShieldCheck size={32} />
          <div>
            <h2>{eligibility.title}</h2><p>{eligibility.body}</p>
            {bootstrap?.eligibility.reason === "birth_date_required" ? (
              <form className="ai-birth-date-form" onSubmit={saveBirthDate}>
                <label htmlFor="ai-date-of-birth">Ngày sinh</label>
                <input id="ai-date-of-birth" type="date" value={dateOfBirth} onChange={(event) => setDateOfBirth(event.target.value)} required />
                <button type="submit" disabled={!dateOfBirth || savingBirthDate}>{savingBirthDate ? "Đang lưu…" : "Lưu và tiếp tục"}</button>
                {error ? <p className="ai-inline-error" role="alert">{error}</p> : null}
              </form>
            ) : <a href="https://thayvinhtoan.vn/#lien-he">Liên hệ hỗ trợ</a>}
          </div>
        </section>
      ) : (
        <div className="ai-workspace">
          <aside className="ai-conversation-rail">
            <button className="ai-new-chat" type="button" onClick={startConversation}><MessageSquarePlus size={18} /> Cuộc trò chuyện mới</button>
            <div className="ai-rail-label">Gần đây</div>
            <div className="ai-conversation-list">
              {gradeConversations.length ? gradeConversations.map((conversation) => (
                <button className={activeId === conversation.id ? "is-active" : ""} key={conversation.id} type="button" onClick={() => openConversation(conversation)}>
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

            <div className="ai-messages" aria-live="polite">
              {messages.length ? messages.map((message) => <MessageBubble message={message} key={message.id} />) : (
                <div className="ai-welcome">
                  <div className="ai-orb"><SafeBrandImage src={undefined} alt="Thầy Vinh" /></div>
                  <h2>Hôm nay con muốn hiểu bài nào?</h2>
                  <p>Con hãy gửi đề bài hoặc nói phần đang vướng. Thầy Vinh AI sẽ gợi mở để con tự tìm ra cách làm.</p>
                  <div className="ai-suggestions">
                    {["Giúp con hiểu bài đang học", "Giao cho con một bài luyện tập theo mức con làm được", "Chấm và nhận xét bài làm của con"].map((item) => (
                      <button type="button" key={item} onClick={() => setQuestion(item)}><BookOpenCheck size={16} /> {item}</button>
                    ))}
                  </div>
                </div>
              )}
              <div ref={chatEndRef} />
            </div>

            {error ? <div className="ai-inline-error" role="alert"><CircleAlert size={17} /> {error}</div> : null}
            <form className="ai-composer" onSubmit={sendQuestion}>
              <textarea aria-label="Câu hỏi cho Thầy Vinh AI" placeholder="Nhập câu hỏi hoặc phần con chưa hiểu…" value={question} onChange={(event) => setQuestion(event.target.value)} maxLength={6000} rows={2} disabled={sending} />
              <button type="submit" aria-label="Gửi câu hỏi" disabled={!question.trim() || sending}>{sending ? <LoaderCircle className="spin" size={20} /> : <Send size={20} />}</button>
              <p>AI có thể nhầm. Con hãy đối chiếu học liệu và hỏi người lớn khi cần.</p>
            </form>
          </section>
        </div>
      )}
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
      if (event === "delta") await typeAnswerDelta(String(payload.delta || ""), onDelta);
      if (event === "done") onDone(Array.isArray(payload.citations) ? payload.citations : []);
    }
    if (done) break;
  }
}

async function typeAnswerDelta(delta: string, onDelta: (delta: string) => void | Promise<void>) {
  const words = delta.match(/\S+\s*|\s+/gu) || [delta];
  for (const word of words) {
    await onDelta(word);
    await wait(28);
  }
}

function wait(milliseconds: number) {
  return new Promise<void>((resolve) => window.setTimeout(resolve, milliseconds));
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
