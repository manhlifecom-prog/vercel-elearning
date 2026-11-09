"use client";
import { useEffect, useState } from "react";
import type {
  TeachingAgent,
  PracticeDocument,
  AgentUsage,
} from "@/lib/teaching-agent-types";
const API = "/hoc/api/ai";
export default function TeachingAgentPicker({
  agentId,
  documentId,
  conversationId,
  disabled,
  usageRevision,
  onSelect,
  onAgentChange,
}: {
  agentId: string;
  documentId: string;
  conversationId: string;
  disabled: boolean;
  usageRevision: number;
  onSelect: (agentId: string, documentId: string) => void;
  onAgentChange: (agent: TeachingAgent | null) => void;
}) {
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
      .then((p) => setAgents(p.agents || []))
      .catch((e) => {
        if (!controller.signal.aborted) setError(e.message);
      });
    return () => controller.abort();
  }, []);
  const selected = agents.find((a) => a.id === agentId) || null;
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
    fetch(`${API}/practice-documents/${documentId}`, {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(read)
      .then((p) => setPreviewState({ id: documentId, value: p.document }))
      .catch((e) => {
        if (!controller.signal.aborted) setError(e.message);
      });
    return () => controller.abort();
  }, [documentId]);
  const documents = documentState.agentId === agentId ? documentState.rows : [];
  const loading = Boolean(agentId && documentState.agentId !== agentId);
  const usage =
    usageState?.key === `${agentId}:${conversationId}:${usageRevision}`
      ? usageState.value
      : null;
  const preview = previewState?.id === documentId ? previewState.value : null;
  if (!agents.length && !error) return null;
  return (
    <section
      className="ai-teaching-picker"
      aria-label="Chọn giáo án và đề luyện"
    >
      <div className="ai-teaching-fields">
        <label htmlFor="ai-teaching-agent">
          Giáo án AI
          <select
            id="ai-teaching-agent"
            value={agentId}
            disabled={disabled}
            onChange={(e) => {
              setError("");
              onSelect(e.target.value, "");
            }}
          >
            <option value="">Thầy Vinh AI · Học tự do</option>
            {agents.map((a) => (
              <option key={a.id} value={a.id} disabled={!a.accessible}>
                {a.name}
                {!a.accessible ? " · Cần cấp quyền" : ""}
              </option>
            ))}
          </select>
        </label>
        {agentId ? (
          <label htmlFor="ai-practice-document">
            Đề luyện
            <select
              id="ai-practice-document"
              value={documentId}
              disabled={disabled || loading}
              onChange={(e) => {
                setError("");
                onSelect(agentId, e.target.value);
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
        ) : null}
      </div>
      {selected ? (
        <>
          <p>{selected.description}</p>
          {selected.greeting ? (
            <p className="ai-teaching-greeting">{selected.greeting}</p>
          ) : null}
          {usage ? (
            <p className="ai-teaching-usage" role="status">
              {usage.limit == null
                ? "Không giới hạn theo chu kỳ"
                : `Đã dùng ${usage.used}/${usage.limit} lượt trong ${selected.cycle === "day" ? "ngày" : selected.cycle === "week" ? "tuần" : "tháng"}`}
              {usage.conversationLimit != null
                ? ` · Hội thoại ${usage.conversationUsed || 0}/${usage.conversationLimit} lượt`
                : ""}{" "}
              · Đặt lại lúc {selected.reset_hour}:00 giờ Việt Nam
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
              href={`${API}/practice-documents/${documentId}?download=1`}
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
