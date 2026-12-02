"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { consumeAnswerStream } from "@/lib/consume-answer-stream";
import { createTextReveal } from "@/lib/text-reveal";
import {
  BookOpenCheck,
  History,
  X,
  CircleAlert,
  LoaderCircle,
  MessageSquarePlus,
  Send,
  ShieldCheck,
  Sparkles,
  SlidersHorizontal,
  ChevronDown,
} from "lucide-react";
import { SafeBrandImage, TVT_APPROVED_PORTRAIT } from "@/components/BrandedMedia";
import TeacherAvatar from "./TeacherAvatar";

import TeachingAgentPicker from './TeachingAgentPicker';
import PracticeSessionHints, {type PracticeNotice} from './PracticeSessionHints';
import type {TeachingAgent} from '@/lib/teaching-agent-types';

const loadMessageBubble = () => import("./AiMessageBubble");
const MessageBubble = dynamic(loadMessageBubble, { loading: () => <p className="ai-history-loading" role="status">Đang hiển thị tin nhắn…</p> });

const API_BASE = "/hoc/api/ai";
const HISTORY_PAGE_SIZE = 30;
const HISTORY_STORAGE_KEY = "tv-hoc-ai-history";
const MATH_LEVEL_LABELS: Record<string, string> = { foundation: "Cần củng cố", average: "Trung bình", good: "Khá", advanced: "Giỏi" };

type Conversation = {
  id: string;
  title: string;
  course_id: string;
  answer_mode: "guided" | "direct";
  last_message_at: string;
  created_at?: string;
  current_grade?: number | null;
  teaching_agent_id?: string | null;
  practice_document_id?: string | null;
};

export type ChatMessage = {
  id: string;
  role: "user" | "assistant" | "event";
  attachment?:{title:string;href:string};
  content: string;
  citations?: Array<{ title?: string }>;
  model?: string;
  input_tokens?: number;
  output_tokens?: number;
  usage?: {inputTokens:number;outputTokens:number;totalTokens:number} | null;
  pending?: boolean;
  elapsedMs?: number;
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
  const revealRef = useRef<ReturnType<typeof createTextReveal> | null>(null);
  useEffect(() => () => revealRef.current?.cancel(), []);
  const historyRequestRef = useRef<AbortController | null>(null);
  const historyCacheRef = useRef(new Map<string, ChatMessage[]>());
  const [openingConversation, setOpeningConversation] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  // Lần đầu không tự mở (QA P3-3): thẻ giáo viên hiện gợi ý "Chọn lớp" thay vì phủ nền lên chat.
  const [setupOpen, setSetupOpen] = useState(false);
  const setupPanelRef = useRef<HTMLDivElement>(null);
  const setupToggleRef = useRef<HTMLButtonElement>(null);
  const setupWasOpenRef = useRef(false);
  const [visibleConversations, setVisibleConversations] = useState(HISTORY_PAGE_SIZE);
  useEffect(() => {
    if (!historyOpen) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setHistoryOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [historyOpen]);
  useEffect(() => {
    // Setup is a popover/sheet now: Escape closes it like the history drawer.
    if (!setupOpen || historyOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") { setSetupOpen(false); return; }
      if (event.key !== "Tab" || !setupPanelRef.current) return;
      const items = Array.from(setupPanelRef.current.querySelectorAll<HTMLElement>("select, input, button, textarea, a[href]")).filter(el => !(el as HTMLButtonElement).disabled && el.offsetParent !== null);
      if (!items.length) return;
      const first = items[0], last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      else if (!setupPanelRef.current.contains(document.activeElement)) { event.preventDefault(); first.focus(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setupOpen, historyOpen]);
  useEffect(() => {
    // Focus vào ô đầu khi mở, trả focus về thẻ giáo viên khi đóng (QA P3-2).
    if (setupOpen) {
      setupWasOpenRef.current = true;
      const frame = requestAnimationFrame(() => setupPanelRef.current?.querySelector<HTMLElement>("select:not(:disabled), input:not(:disabled), button:not(:disabled)")?.focus());
      return () => cancelAnimationFrame(frame);
    }
    if (setupWasOpenRef.current) { setupWasOpenRef.current = false; setupToggleRef.current?.focus(); }
  }, [setupOpen]);
  // Desktop rail state mirrors <html data-ai-history>; the inline script only runs on full page loads,
  // so re-apply the saved choice here too (client-side navigation into /hoc/ai).
  const [desktopHistoryOpen, setDesktopHistoryOpen] = useState(true);
  const [isMobileLayout, setIsMobileLayout] = useState(false);
  useEffect(() => {
    let saved: string | null = null;
    try { saved = localStorage.getItem(HISTORY_STORAGE_KEY); } catch { /* storage unavailable */ }
    const state = saved === "collapsed" ? "collapsed" : "open";
    document.documentElement.dataset.aiHistory = state;
    setDesktopHistoryOpen(state === "open");
    const media = window.matchMedia("(max-width: 720px)");
    const sync = () => setIsMobileLayout(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);
  function toggleHistory() {
    if (window.matchMedia("(max-width: 720px)").matches) { setHistoryOpen(value => !value); return; }
    const next = document.documentElement.dataset.aiHistory === "collapsed" ? "open" : "collapsed";
    document.documentElement.dataset.aiHistory = next;
    setDesktopHistoryOpen(next === "open");
    try { localStorage.setItem(HISTORY_STORAGE_KEY, next); } catch { /* storage unavailable */ }
  }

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
    void loadMessageBubble().catch(() => {});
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
    setHistoryOpen(false);
    if (sending || (activeId === conversation.id && !error)) return;
    if (activeId && !openingConversation) historyCacheRef.current.set(activeId, messages);
    historyRequestRef.current?.abort();
    const controller = new AbortController();
    historyRequestRef.current = controller;
    const cached = historyCacheRef.current.get(conversation.id);
    setActiveId(conversation.id);
    setTeachingAgentId(conversation.teaching_agent_id || "");
    setPracticeDocumentId(conversation.practice_document_id || "");
    setAnswerMode(conversation.answer_mode || "guided");
    setMessages(cached || []);
    followMessagesRef.current = true;
    setOpeningConversation(true);
    setError("");
    try {
      const response = await fetch(`${API_BASE}/conversations/${conversation.id}`, { cache: "no-store", signal: AbortSignal.any([controller.signal, AbortSignal.timeout(30000)]) });
      const payload = await readJson(response);
      if (controller.signal.aborted) return;
      if (!response.ok) throw new Error(payload.error || "Không thể tải cuộc trò chuyện.");
      setActiveId(conversation.id);
      const loadedConversation = payload.conversation as Conversation;
      setConversations(rows=>rows.map(row=>row.id===conversation.id ? {...row,...loadedConversation} : row));
      setTeachingAgentId(loadedConversation.teaching_agent_id || "");
      setPracticeDocumentId(loadedConversation.practice_document_id || "");
      setAnswerMode(loadedConversation.answer_mode || "guided");
      followMessagesRef.current = true;
      const loaded = Array.isArray(payload.messages) ? payload.messages as ChatMessage[] : [];
      historyCacheRef.current.set(conversation.id, loaded);
      setMessages(loaded);
    } catch (reason) {
      if (!controller.signal.aborted) setError(messageOf(reason));
    } finally {
      if (!controller.signal.aborted) setOpeningConversation(false);
    }
  }

  function startConversation() {
    setHistoryOpen(false);
    if (activeId && !openingConversation) historyCacheRef.current.set(activeId, messages);
    historyRequestRef.current?.abort();
    setOpeningConversation(false);
    followMessagesRef.current = true;
    setActiveId("");
    setPracticeDocumentId("");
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
      setSetupOpen(false);
    } catch (reason) { setGradeNotice(messageOf(reason)); }
    finally { setSavingGrade(false); }
  }

  async function ensureConversation(options?:{documentId:string;title:string}) {
    if (activeId&&!options) return activeId;
    const courseId = bootstrap?.enrollments.find(item => item.courseId === `course_grade_${bootstrap.profile.currentGrade}`)?.courseId || "tvt-free-secret-gifts";
    const response = await fetch(`${API_BASE}/conversations`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ courseId, answerMode, teachingAgentId: teachingAgentId || null, practiceDocumentId: options?.documentId || practiceDocumentId || null, title: options?.title || question.slice(0, 70) || "Hỏi Thầy Vinh AI" }),
    });
    const payload = await readJson(response);
    if (!response.ok) throw new Error(payload.error || "Không thể tạo cuộc trò chuyện.");
    const conversation = payload.conversation as Conversation;
    setActiveId(conversation.id);
    setConversations((current) => [conversation, ...current]);
    return conversation.id;
  }

  const pendingNotices=useRef<PracticeNotice[]>([]);
  const savingNotices=useRef<Promise<void>|null>(null);
  const flushNotices=useCallback(async()=>{
    if(savingNotices.current)return savingNotices.current;
    const task=(async()=>{while(pendingNotices.current.length){const n=pendingNotices.current[0];const response=await fetch(`${API_BASE}/practice-events`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(n)});const payload=await readJson(response);if(!response.ok)throw new Error(payload.error||'Chưa lưu được thông báo học tập.');pendingNotices.current.shift();const saved=payload.event as ChatMessage;setMessages(rows=>rows.map(row=>row.id===n.eventKey?{...saved,pending:false}:row));}})();savingNotices.current=task;try{await task;}finally{savingNotices.current=null;}
  },[]);
  const handleNotice=useCallback((notice:PracticeNotice)=>{pendingNotices.current.push(notice);setMessages(rows=>[...rows,{id:notice.eventKey,role:'event',content:notice.content,pending:true}]);void flushNotices().catch(e=>setError(messageOf(e)));},[flushNotices]);
  async function sendQuestion(event:FormEvent){event.preventDefault();await sendContent(question);}
  async function sendContent(contentInput:string,practice?:{id:string;title:string;content:string;fileUrl:string|null}){
    const requestStarted=performance.now();
    const content=contentInput.trim();
    if(!content||sending||openingConversation||!bootstrap?.eligibility.enabled)return;
    followMessagesRef.current = true;
    setSending(true);
    setError("");
    setQuestion("");
    const userMessage: ChatMessage = { id: `user-${crypto.randomUUID()}`, role: "user", content, ...(practice?.fileUrl?{attachment:{title:practice.title,href:`${API_BASE}/practice-documents/${practice.id}?agentId=${teachingAgentId}&download=1`}}:{}) };
    const assistantId = `assistant-${crypto.randomUUID()}`;
    setMessages((current) => [...current, userMessage, { id: assistantId, role: "assistant", content: "", pending: true }]);

    const reveal = createTextReveal(delta => {
      setMessages(rows => rows.map(message => message.id === assistantId
        ? { ...message, content: message.content + delta, pending: true } : message));
    }, {
      requestFrame: callback => window.requestAnimationFrame(callback),
      cancelFrame: id => window.cancelAnimationFrame(id),
      now: () => performance.now(),
      shouldAnimate: () => !document.hidden && !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    });
    revealRef.current = reveal;
    const handleVisibility = () => { if (document.hidden) reveal.flush(); };
    document.addEventListener("visibilitychange", handleVisibility);
    let completion: Pick<ChatMessage, "citations" | "usage" | "model"> = {};
    try {
      await flushNotices();
      const conversationId = await ensureConversation(practice?{documentId:practice.id,title:practice.title}:undefined);
      const response = await fetch(`${API_BASE}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
        signal: AbortSignal.timeout(110000),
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
      await consumeAnswerStream(response, delta => reveal.append(delta), (citations, usage, model) => {
        completion = { citations, usage, model };
      });
      await reveal.finish();
      setMessages(current => current.map(message => message.id === assistantId
        ? { ...message, ...completion, pending: false, elapsedMs: Math.round(performance.now() - requestStarted) }
        : message));
    } catch (reason) {
      reveal.cancel();
      setError(messageOf(reason));
      setQuestion(content);
      setMessages((current) => current.filter((message) => (
        message.id !== assistantId && message.id !== userMessage.id
      )));
    } finally {
      reveal.cancel();
      if (revealRef.current === reveal) revealRef.current = null;
      document.removeEventListener("visibilitychange", handleVisibility);
      setSending(false);
      setUsageRevision(value => value + 1);
    }
  }

  const lastChatMessageId = messages.filter(m=>m.role!=='event').at(-1)?.id;
  const gradeConversations = conversations.filter(conversation => (!bootstrap?.profile.currentGrade || conversation.current_grade == null || conversation.current_grade === bootstrap.profile.currentGrade) && (conversation.teaching_agent_id || "") === teachingAgentId);

  const eligibilityMessage = bootstrap && !bootstrap.eligibility.enabled
    ? "Tài khoản đang chờ hỗ trợ kích hoạt AI. Vui lòng liên hệ thầy cô."
    : "";

  const levelLabel = MATH_LEVEL_LABELS[mathLevel] || "";
  const setupTeacher = teachingAgent?.name || "Thầy Vinh AI";
  const setupDetail = [!teachingAgentId && grade ? `Lớp ${grade}` : "", !teachingAgentId ? levelLabel : ""].filter(Boolean).join(" · ");
  const setupHint = !grade && !teachingAgentId ? "Chọn lớp để bắt đầu" : "";

  return (
    <main className="ai-page">
      <h1 className="ai-accessible-title">{teachingAgent?.name || "Thầy Vinh AI"}</h1>
      {setupOpen ? <button type="button" className="ai-setup-backdrop" aria-label="Đóng thiết lập học tập" tabIndex={-1} onClick={() => setSetupOpen(false)} /> : null}
      <div id="ai-learning-setup" ref={setupPanelRef} className="ai-setup-panel" role="dialog" aria-modal={isMobileLayout ? true : undefined} aria-label="Thiết lập học tập" hidden={!setupOpen}>
      <TeachingAgentPicker profileControls={!teachingAgentId?<section className="ai-grade-picker" aria-label="Chọn khối lớp học Toán">
        <form onSubmit={saveGrade}>
          <label htmlFor="ai-current-grade">Khối lớp
          <select id="ai-current-grade" value={grade} onChange={event => setGrade(event.target.value)} disabled={savingGrade || sending} required>
            <option value="">Chọn khối lớp</option>
            {Array.from({ length: 12 }, (_, index) => index + 1).map(value => <option key={value} value={value}>Lớp {value}</option>)}
          </select>
          </label>
          <label htmlFor="ai-math-level">Học lực
          <select id="ai-math-level" value={mathLevel} onChange={event => setMathLevel(event.target.value)} disabled={savingGrade || sending}>
            <option value="">Chưa rõ · AI sẽ hỏi con</option><option value="foundation">Cần củng cố</option><option value="average">Trung bình</option><option value="good">Khá</option><option value="advanced">Giỏi</option>
          </select>
          </label>
          <button type="submit" disabled={!grade || savingGrade || sending || loading || (grade === String(bootstrap?.profile.currentGrade ?? "") && mathLevel === (bootstrap?.profile.mathLevel || ""))}>{savingGrade ? "Đang lưu…" : "Lưu lựa chọn"}</button>
          {gradeNotice ? <span role="status">{gradeNotice}</span> : null}
        </form>
      </section>:null} currentGrade={Number(grade) || null} agentId={teachingAgentId} documentId={practiceDocumentId} conversationId={activeId} disabled={sending || openingConversation} usageRevision={usageRevision} onAgentChange={handleAgentChange} onStartPractice={async document=>{startConversation();setPracticeDocumentId(document.id);await sendContent(`Con chọn đề: ${document.title}. Hãy hướng dẫn con làm từng câu; chưa đưa đáp án trước khi con thử.`,document);}} onSelect={(agentId, documentId) => { startConversation(); setTeachingAgentId(agentId); setPracticeDocumentId(documentId); }} />
      </div>
        <div className={`ai-workspace${historyOpen ? " is-history-open" : ""}`}>
          <script suppressHydrationWarning dangerouslySetInnerHTML={{ __html: `try{document.documentElement.dataset.aiHistory=localStorage.getItem("${HISTORY_STORAGE_KEY}")==="collapsed"?"collapsed":"open"}catch(e){}` }} />
          {historyOpen ? <button type="button" className="ai-history-backdrop" aria-label="Đóng lịch sử" onClick={() => setHistoryOpen(false)} /> : null}
          <aside id="ai-conversation-history" className="ai-conversation-rail" aria-label="Lịch sử trò chuyện">
            <button type="button" className="ai-mobile-close-history" aria-label="Đóng lịch sử" onClick={() => setHistoryOpen(false)}><X size={18} /></button>
            <button className="ai-new-chat" type="button" disabled={sending} onClick={startConversation}><MessageSquarePlus size={18} /> Cuộc trò chuyện mới</button>
            <div className="ai-rail-label">Gần đây</div>
            {loading ? <div className="ai-history-skeleton" role="status" aria-label="Đang tải lịch sử…">{[0, 1, 2, 3, 4].map(item => <span key={item} />)}</div> : null}
            <div className="ai-conversation-list">
              {gradeConversations.length ? gradeConversations.slice(0, visibleConversations).map((conversation) => (
                <button className={activeId === conversation.id ? "is-active" : ""} key={conversation.id} type="button" disabled={sending} onClick={() => openConversation(conversation)}>
                  <span>{conversation.title}</span><small>{formatDate(conversation.last_message_at)}</small>
                </button>
              )) : loading ? null : <p>Chưa có cuộc trò chuyện nào.</p>}
              {gradeConversations.length > visibleConversations ? <button type="button" className="ai-history-more" onClick={() => setVisibleConversations(count => count + HISTORY_PAGE_SIZE)}>Xem thêm {Math.min(HISTORY_PAGE_SIZE, gradeConversations.length - visibleConversations)} cuộc trò chuyện</button> : null}
            </div>
            <div className="ai-privacy-note"><ShieldCheck size={17} /><span>Lịch sử chat được bảo vệ và tự xóa theo chính sách lưu trữ.</span></div>
          </aside>

          <section className="ai-chat-panel" aria-label="Trò chuyện với Thầy Vinh AI">
            <div className="ai-chat-toolbar">
              <div className="ai-mobile-chat-actions">
                <button type="button" aria-label="Ẩn/mở lịch sử trò chuyện" title="Lịch sử trò chuyện" aria-expanded={isMobileLayout ? historyOpen : desktopHistoryOpen} aria-controls="ai-conversation-history" onClick={toggleHistory}><History size={18} /></button>
                <button type="button" className="ai-toolbar-new" aria-label="Tạo cuộc trò chuyện mới" title="Cuộc trò chuyện mới" disabled={sending} onClick={startConversation}><MessageSquarePlus size={18} /></button>
              </div>
              <button type="button" ref={setupToggleRef} className={`ai-setup-toggle${!grade && !teachingAgentId ? " needs-setup" : ""}`} aria-haspopup="dialog" aria-expanded={setupOpen} aria-controls="ai-learning-setup" title="Thiết lập học tập: giáo viên, khối lớp, học lực" onClick={() => setSetupOpen(value => !value)}>
                <span className="ai-setup-avatar" aria-hidden="true"><TeacherAvatar agent={teachingAgent || { name: "Thầy Vinh AI", avatar_url: TVT_APPROVED_PORTRAIT }} /></span>
                <span className="ai-setup-summary"><span className="ai-setup-teacher">{setupTeacher}</span>{setupDetail || setupHint ? <span className="ai-setup-detail"><span className="ai-setup-sep"> · </span>{setupDetail || setupHint}</span> : null}</span>
                <span className="ai-setup-label"><SlidersHorizontal size={15} aria-hidden="true" /> Thiết lập học tập</span>
                <ChevronDown size={16} aria-hidden="true" className="ai-setup-chevron" />
              </button>
              <div className="ai-toolbar-greeting"><Sparkles size={17} /><strong>Xin chào {firstName(studentName)}</strong></div>
              {!teachingAgentId?<label>Kiểu trả lời
                <select value={answerMode} onChange={(event) => setAnswerMode(event.target.value as "guided" | "direct")} disabled={sending}>
                  <option value="guided">Gợi mở từng bước</option>
                  <option value="direct">Giải thích trực tiếp</option>
                </select>
              </label>:null}
            </div>

            <div className="ai-messages" ref={messagesRef} aria-live="polite" aria-busy={openingConversation} onScroll={() => { const panel = messagesRef.current; if (panel) followMessagesRef.current = panel.scrollHeight - panel.scrollTop - panel.clientHeight < 100; }}>
              {openingConversation ? <p className="ai-history-loading" role="status">Đang mở cuộc trò chuyện…</p> : null}
              {openingConversation && !messages.length ? <p className="ai-history-loading" role="status">Đang mở cuộc trò chuyện…</p> : messages.length ? messages.map((message) => message.role==='event'?<div className="ai-chat-event" role="status" key={message.id}>{message.content}{message.pending?<small> · Đang lưu…</small>:null}</div>:message.pending && !message.content ? <article className="ai-message assistant" key={message.id}><div className="ai-message-avatar">AI</div><div className="ai-typing" role="status"><span>Thầy Vinh AI đang soạn</span><i aria-hidden="true"><b /><b /><b /></i></div></article> : <MessageBubble message={message} key={message.id} avatarUrl={teachingAgent?.avatar_url||undefined} agentName={teachingAgent?.name} disabled={sending || openingConversation} onAnswer={message.id === lastChatMessageId && !sending ? answer=>{void sendContent(answer);} : undefined} />) : (
                <div className="ai-welcome">
                  <div className="ai-orb">{teachingAgent && !teachingAgent.avatar_url ? <span aria-label={teachingAgent.name}>AI</span> : <SafeBrandImage src={teachingAgent?.avatar_url||undefined} alt={teachingAgent?.name||"Thầy Vinh"} />}</div>
                  <h2>{teachingAgentId ? teachingAgent?.name : mathLevel ? "Hôm nay con muốn hiểu bài nào?" : "Con thấy môn Toán của mình ở mức nào?"}</h2>
                  <p>{teachingAgent?.greeting ? teachingAgent.greeting : teachingAgentId ? teachingAgent?.description : mathLevel ? "Con hãy gửi đề bài hoặc nói phần đang vướng. Thầy Vinh AI sẽ gợi mở để con tự tìm ra cách làm." : "Cần củng cố, trung bình, khá hay giỏi? Nếu chưa biết, con cứ nói để thầy hỏi từng câu ngắn rồi chọn bài phù hợp."}</p>
                  {!teachingAgentId?<div className="ai-suggestions">
                    {(mathLevel ? ["Giúp con hiểu bài đang học", "Giao cho con một bài luyện tập theo mức con làm được", "Chấm và nhận xét bài làm của con"] : ["Con chưa biết học lực, thầy hỏi con vài câu nhé", "Giúp con hiểu bài đang học"]).map((item) => (
                      <button type="button" key={item} onClick={() => setQuestion(item)}><BookOpenCheck size={16} /> {item}</button>
                    ))}
                  </div>:null}
                </div>
              )}
              <div ref={chatEndRef} />
            </div>

            <div>{error || eligibilityMessage ? <div className="ai-inline-error" role="alert"><CircleAlert size={17} /> {error || eligibilityMessage}{!bootstrap && !loading ? <button type="button" onClick={() => { setLoading(true); refreshBootstrap().catch(reason => setError(messageOf(reason))).finally(() => setLoading(false)); }}>Thử lại</button> : null}</div> : null}</div>
            <PracticeSessionHints key={`${teachingAgentId}:${activeId}`} agent={teachingAgent} practiceDocumentId={practiceDocumentId} startedAt={conversations.find(c=>c.id===activeId)?.created_at || ""} conversationId={activeId} turn={messages.filter(m=>m.role==='assistant'&&!m.pending).length} awaitingStudent={messages.filter(m=>m.role!=='event').at(-1)?.role==='assistant'} disabled={sending||openingConversation} onNotice={handleNotice} />
            <form className="ai-composer" onSubmit={sendQuestion}>
              <textarea onFocus={() => { void loadMessageBubble().catch(() => {}); }} aria-label="Câu hỏi cho Thầy Vinh AI" placeholder="Nhập câu hỏi hoặc phần con chưa hiểu…" value={question} onChange={(event) => setQuestion(event.target.value)} maxLength={6000} rows={2} disabled={sending || openingConversation} onKeyDown={event => { if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); event.currentTarget.form?.requestSubmit(); } }} />
              <button type="submit" aria-label="Gửi câu hỏi" disabled={!question.trim() || sending || openingConversation || loading || !bootstrap?.eligibility.enabled}>{sending ? <LoaderCircle className="spin" size={20} /> : <Send size={20} />}</button>
              <p>AI có thể nhầm. Con hãy đối chiếu học liệu và hỏi người lớn khi cần.</p>
            </form>
          </section>
        </div>
    </main>
  );
}


async function readJson(response: Response) {
  return response.json().catch(() => ({})) as Promise<Record<string, unknown> & { error?: string }>;
}

async function fetchBootstrap() {
  const response = await fetch(`${API_BASE}/bootstrap`, { cache: "no-store", signal: AbortSignal.timeout(30000) });
  const payload = await readJson(response);
  if (!response.ok) throw new Error(payload.error || "Không thể mở Thầy Vinh AI.");
  return payload as unknown as Bootstrap;
}

function messageOf(reason: unknown) {
  if (reason instanceof Error && (reason.name === "TimeoutError" || reason.name === "AbortError")) return "Kết nối đang chậm. Con thử lại giúp thầy nhé.";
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
