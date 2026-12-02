"use client";
import { useEffect, useState, type ReactNode } from "react";
import type {
  TeachingAgent,
  PracticeDocument,
  AgentUsage,
} from "@/lib/teaching-agent-types";
import {choosePracticeDocument} from "@/lib/practice-selection";
import { TVT_APPROVED_PORTRAIT } from "./BrandedMedia";
import TeacherAvatar from "./TeacherAvatar";
import { DEFAULT_TUTOR_AGENT_ID } from "@/lib/default-tutor";
const API = "/hoc/api/ai";
export default function TeachingAgentPicker({
  agentId,
  profileControls,
  currentGrade,
  documentId,
  conversationId,
  disabled,
  usageRevision,
  onSelect,
  onAgentChange,
  onStartPractice,
}: {
  agentId: string;
  profileControls?: ReactNode;
  currentGrade: number | null;
  documentId: string;
  conversationId: string;
  disabled: boolean;
  usageRevision: number;
  onSelect: (agentId: string, documentId: string) => void;
  onAgentChange: (agent: TeachingAgent | null) => void;
  onStartPractice: (document: {
    id: string;
    title: string;
    content: string;
    fileUrl: string | null;
  }) => Promise<void>;
}) {
  const [practiceGrade, setPracticeGrade] = useState<number | null>(null);
  const [starting, setStarting] = useState(false),
    [practiceOpen, setPracticeOpen] = useState(false);
  const [agents, setAgents] = useState<TeachingAgent[]>([]),
    [documentState, setDocumentState] = useState<{
      agentId: string;
      rows: PracticeDocument[];
    }>({ agentId: "", rows: [] }),
    [usageState, setUsageState] = useState<{
      key: string;
      value: AgentUsage;
    } | null>(null),
    [error, setError] = useState(""),
    [previewState, setPreviewState] = useState<{
      id: string;
      value: { title: string; content: string; fileUrl: string | null };
    } | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    fetch(`${API}/teaching-agents`, {
      signal: controller.signal,
      cache: "no-store",
    })
      .then(read)
      .then((p) => setAgents((p.agents || []).map((a:TeachingAgent)=>a.id===DEFAULT_TUTOR_AGENT_ID ? {...a,avatar_url:a.avatar_url||TVT_APPROVED_PORTRAIT} : a)))
      .catch((e) => {
        if (!controller.signal.aborted) setError(e.message);
      });
    return () => controller.abort();
  }, []);
  const selected = agents.find((a) => a.id === (agentId || DEFAULT_TUTOR_AGENT_ID)) || null;
  useEffect(() => {
    onAgentChange(selected);
  }, [selected, onAgentChange]);
  useEffect(() => {
    const controller = new AbortController();
    if (!agentId) return;
    fetch(`${API}/teaching-agents/${agentId}/documents`, {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(read)
      .then((p) => setDocumentState({ agentId, rows: p.documents || [] }))
      .catch((e) => {
        if (!controller.signal.aborted) setError(e.message);
      });
    return () => controller.abort();
  }, [agentId]);
  useEffect(() => {
    const controller = new AbortController();
    if (!agentId) return;
    const qs = conversationId
      ? `?conversationId=${encodeURIComponent(conversationId)}`
      : "";
    fetch(`${API}/teaching-agents/${agentId}/usage${qs}`, {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(read)
      .then((p) =>
        setUsageState({
          key: `${agentId}:${conversationId}:${usageRevision}`,
          value: p.usage,
        }),
      )
      .catch((e) => {
        if (!controller.signal.aborted) setError(e.message);
      });
    return () => controller.abort();
  }, [agentId, conversationId, usageRevision]);
  useEffect(() => {
    const controller = new AbortController();
    if (!documentId) return;
    fetch(`${API}/practice-documents/${documentId}?agentId=${agentId}`, {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(read)
      .then((p) => setPreviewState({ id: documentId, value: p.document }))
      .catch((e) => {
        if (!controller.signal.aborted) setError(e.message);
      });
    return () => controller.abort();
  }, [documentId, agentId]);
  const allDocuments = documentState.agentId === agentId ? documentState.rows : [];
  const selectedGrade = practiceGrade ?? currentGrade ?? 0;
  const documents = selectedGrade ? allDocuments.filter(d => d.grade == null || d.grade === selectedGrade) : [];
  async function startDocument(id: string) {
    setError("");
    setStarting(true);
    try {
      const payload = await read(await fetch(`${API}/practice-documents/${id}?agentId=${agentId}`, { cache: "no-store" }));
      await onStartPractice(payload.document);
      setPracticeOpen(false);
    } catch (e) { setError(e instanceof Error ? e.message : "Chưa mở được đề."); }
    finally { setStarting(false); }
  }
  const loading = Boolean(agentId && documentState.agentId !== agentId);
  const usage =
    usageState?.key === `${agentId}:${conversationId}:${usageRevision}`
      ? usageState.value
      : null;
  const preview = previewState?.id === documentId ? previewState.value : null;
  return (
    <section
      className="ai-teaching-picker"
      aria-label="Chọn giáo án và đề luyện"
    >
      <div className="ai-teaching-fields">
        <div className="ai-teacher-identity">
          <div className="ai-teacher-avatar"><TeacherAvatar agent={selected || {id:DEFAULT_TUTOR_AGENT_ID,name:"Thầy Vinh AI"}}/></div>
        <label htmlFor="ai-teaching-agent">
          Giáo viên AI
          <select
            id="ai-teaching-agent"
            value={agentId}
            disabled={disabled || starting}
            onChange={(e) => {
              setError("");
              setPracticeGrade(null);
              onSelect(e.target.value, "");
            }}
          >
            <option value="">{agents.find(a=>a.id===DEFAULT_TUTOR_AGENT_ID)?.name || "Thầy Vinh AI"} · Học tự do</option>
            {agents.filter(a=>a.id!==DEFAULT_TUTOR_AGENT_ID).map((a) => (
              <option key={a.id} value={a.id} disabled={!a.accessible}>
                {a.name}
                {!a.accessible ? " · Cần cấp quyền" : ""}
              </option>
            ))}
          </select>
        </label>
        </div>
        {profileControls}
        {agentId && selected?.practice_enabled ? (
          <div className="ai-practice-controls">
            <button
              type="button"
              className="ai-practice-button"
              disabled={disabled || starting}
              onClick={() => setPracticeOpen((v) => !v)}
            >
              {practiceOpen ? "Ẩn chọn đề" : "Chọn đề"}
            </button>
            <label htmlFor="ai-practice-grade">Khối của đề
              <select id="ai-practice-grade" value={selectedGrade} disabled={disabled || starting} onChange={e=>setPracticeGrade(Number(e.target.value))}>
                <option value={0}>Chọn khối lớp</option>{Array.from({length:12},(_,i)=>i+1).map(g=><option key={g} value={g}>Lớp {g}</option>)}
              </select>
            </label>
            <button type="button" className="ai-practice-button" disabled={disabled || loading || starting || !documents.length} onClick={async()=>{
              const next=choosePracticeDocument(allDocuments,selectedGrade || null,documentId);
              if(next) await startDocument(next.id);
            }}>{starting ? "Đang mở đề…" : "Chọn đề ngẫu nhiên"}</button>
            {!loading && !documents.length ? <p>{selectedGrade ? "Chưa có đề cho khối này. Con có thể chọn khối khác hoặc hỏi giáo viên AI." : "Con chọn khối lớp trước để mở đề phù hợp nhé."}</p> : null}
            <label hidden={!practiceOpen} htmlFor="ai-practice-document">
              Chọn đề để bắt đầu luyện
              <select
                id="ai-practice-document"
                value={documentId}
                disabled={disabled || loading || starting}
                onChange={async (e) => {
                  const id = e.target.value;
                  if (!id) { onSelect(agentId, ""); return; }
                  await startDocument(id);
                }}
              >
                <option value="">
                  {loading ? "Đang tải đề…" : "Chưa chọn đề"}
                </option>
                {documents.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.title}
                    {d.grade ? ` · Lớp ${d.grade}` : ""}
                  </option>
                ))}
              </select>
            </label>
          </div>
        ) : null}
      </div>
      {selected ? (
        <>
          <details className="ai-teacher-info"><summary>Giới thiệu giáo viên</summary><p>{selected.description}</p>
          {selected.greeting ? (
            <p className="ai-teaching-greeting">{selected.greeting}</p>
          ) : null}
          </details>
          {usage ? (
            <p className="ai-teaching-usage" role="status">
              {usage.limit == null
                ? "Không giới hạn theo chu kỳ"
                : (
                    selected.quota_display_text || "Lượt hỏi còn lại: {number}"
                  ).replaceAll(
                    "{number}",
                    String(Math.max(0, usage.limit - usage.used)),
                  )}
              {usage.conversationLimit != null
                ? ` · Cuộc trò chuyện: ${usage.conversationUsed || 0}/${usage.conversationLimit} lượt`
                : ""}
              {usage.limit != null && usage.nextResetAt
                ? ` · Reset ${new Date(usage.nextResetAt).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })}`
                : ""}
            </p>
          ) : null}
        </>
      ) : null}
      {preview ? (
        <details className="ai-practice-preview" key={documentId}>
          <summary>Đề đang học: {preview.title}</summary>
          {preview.content ? <p>{preview.content}</p> : null}
          {preview.fileUrl ? (
            <a
              href={`${API}/practice-documents/${documentId}?agentId=${agentId}&download=1`}
              target="_blank"
              rel="noopener noreferrer"
            >
              Mở tệp đề
            </a>
          ) : null}
        </details>
      ) : null}
      {error ? (
        <p role="alert" className="ai-inline-error">
          {error}
        </p>
      ) : null}
    </section>
  );
}
async function read(response: Response) {
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.error || "Chưa tải được giáo án.");
  return payload;
}
