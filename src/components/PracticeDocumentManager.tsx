"use client";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  getPracticeDocument,
  savePracticeDocument,
  preparePracticeUpload,
  setPracticeDocumentStatus,
} from "@/app/admin/ai/actions";
import type { PracticeDocument } from "@/lib/teaching-agent-types";
const statusLabel = {
  draft: "Bản nháp",
  published: "Đang mở",
  archived: "Đã ẩn",
};
export default function PracticeDocumentManager({
  agentId,
  agentName,
  documents,
  loading,
  onSaved,
}: {
  agentId: string;
  agentName: string;
  documents: PracticeDocument[];
  loading: boolean;
  onSaved: (d: PracticeDocument) => void;
}) {
  const [query, setQuery] = useState(""),
    [grade, setGrade] = useState(""),
    [status, setStatus] = useState(""),
    [kind, setKind] = useState<"exam" | "reference">("exam"),
    [page, setPage] = useState(0);
  const [dirty, setDirty] = useState(false),
    [editorVersion, setEditorVersion] = useState(0);
  const [editing, setEditing] = useState<Partial<PracticeDocument> | null>(
      null,
    ),
    [busy, setBusy] = useState(false),
    [notice, setNotice] = useState(""),
    [preview, setPreview] = useState(false),
    [draftContent, setDraftContent] = useState("");
  useEffect(() => {
    if (!dirty) return;
    const beforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    const leaving = (e: MouseEvent) => {
      const target = e.target as Element | null;
      if (!target) return;
      const link = target.closest("a");
      const teacher = target.closest(".ta-library button");
      if (
        (link &&
          link.target !== "_blank" &&
          link.href !== window.location.href) ||
        teacher
      ) {
        if (
          !window.confirm(
            "\u0110\u1ec1 \u0111ang s\u1eeda ch\u01b0a l\u01b0u. B\u1ecf thay \u0111\u1ed5i \u0111\u1ec3 chuy\u1ec3n m\u1ee5c?",
          )
        ) {
          e.preventDefault();
          e.stopPropagation();
        }
      }
    };
    window.addEventListener("beforeunload", beforeUnload);
    document.addEventListener("click", leaving, true);
    return () => {
      window.removeEventListener("beforeunload", beforeUnload);
      document.removeEventListener("click", leaving, true);
    };
  }, [dirty]);
  function mayDiscard() {
    return (
      !dirty ||
      window.confirm(
        "\u0110\u1ec1 \u0111ang s\u1eeda ch\u01b0a l\u01b0u. B\u1ecf thay \u0111\u1ed5i?",
      )
    );
  }
  const visible = useMemo(
    () =>
      documents.filter(
        (d) =>
          (d.kind || "exam") === kind &&
          (!grade || String(d.grade || "") === grade) &&
          (!status || d.status === status) &&
          (!query || fold(d.title).includes(fold(query))),
      ),
    [documents, kind, grade, status, query],
  );
  const currentPage = Math.min(
    page,
    Math.max(0, Math.ceil(visible.length / 12) - 1),
  );
  const rows = visible.slice(currentPage * 12, (currentPage + 1) * 12);
  async function open(row: PracticeDocument) {
    if (!mayDiscard()) return;
    setBusy(true);
    setNotice("");
    try {
      const d = await getPracticeDocument(agentId, row.id);
      setEditing(d);
      setEditorVersion((v) => v + 1);
      setDirty(false);
      setDraftContent(d.content || "");
      setPreview(false);
    } catch (e) {
      setNotice(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const form = new FormData(e.currentTarget);
    setBusy(true);
    setNotice("");
    try {
      const file = form.get("file");
      if (file instanceof File && file.size) {
        setNotice("Đang tải tệp lên… Vui lòng giữ trang mở.");
        const upload = await preparePracticeUpload(editing?.agent_id || agentId, file.type);
        const body = new FormData();
        body.append("cacheControl", "3600");
        body.append("", file);
        const response = await fetch(upload.signedUrl, { method: "PUT", body });
        if (!response.ok) {
          const result = await response.json().catch(() => ({}));
          throw new Error(result.statusCode === "413" || response.status === 413
            ? "Tệp vượt dung lượng kho lưu trữ hiện tại. Vui lòng liên hệ quản trị để nâng dung lượng."
            : "Tải tệp chưa thành công. Vui lòng kiểm tra kết nối và thử lại.");
        }
        form.delete("file");
        form.set("uploaded_path", upload.path);
        setNotice("Đã tải tệp. Đang lưu học liệu…");
      }
      const saved = await savePracticeDocument(form);
      onSaved(saved);
      setDirty(false);
      setEditing(null);
      setNotice(
        saved.kind === "reference"
          ? "Đã lưu học liệu riêng cho AI."
          : saved.status === "published"
            ? "Đã lưu và mở đề cho học sinh."
            : "Đã lưu đề.",
      );
    } catch (e) {
      setNotice(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  async function changeStatus(row: PracticeDocument) {
    setBusy(true);
    setNotice("");
    try {
      const next = row.status === "published" ? "archived" : "published";
      const saved = await setPracticeDocumentStatus(agentId, row.id, next);
      onSaved(saved);
      setNotice(
        next === "published"
          ? "Đã mở học liệu."
          : "Đã ẩn học liệu. Có thể mở lại trong bộ lọc Đã ẩn.",
      );
    } catch (e) {
      setNotice(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="pd-manager">
      <div className="pd-heading">
        <div>
          <h2>Kho đề · {agentName}</h2>
          <p>Tìm đề theo khối, xem nội dung rồi chọn Sửa hoặc Mở / Ẩn.</p>
        </div>
        <button
          className="ta-primary"
          disabled={busy}
          type="button"
          onClick={() => {
            if (!mayDiscard()) return;
            setDirty(false);
            setEditorVersion((v) => v + 1);
            setEditing({
              kind,
              status: "draft",
              grade: grade ? Number(grade) : null,
            });
            setDraftContent("");
            setNotice("");
            setPreview(false);
          }}
        >
          ＋ {kind === "exam" ? "Thêm đề mới" : "Thêm học liệu"}
        </button>
      </div>
      <div className="pd-kind" role="group" aria-label="Loại học liệu">
        <button
          type="button"
          aria-pressed={kind === "exam"}
          onClick={() => {
            setKind("exam");
            setPage(0);
          }}
        >
          Đề cho học sinh (
          {documents.filter((d) => (d.kind || "exam") === "exam").length})
        </button>
        <button
          type="button"
          aria-pressed={kind === "reference"}
          onClick={() => {
            setKind("reference");
            setPage(0);
          }}
        >
          Học liệu cho AI (
          {documents.filter((d) => d.kind === "reference").length})
        </button>
      </div>
      <div className="pd-filters">
        <label>
          Tìm đề
          <input
            type="search"
            placeholder="Nhập tên đề…"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(0);
            }}
          />
        </label>
        <label>
          Khối lớp
          <select
            value={grade}
            onChange={(e) => {
              setGrade(e.target.value);
              setPage(0);
            }}
          >
            <option value="">Tất cả khối</option>
            {Array.from({ length: 12 }, (_, i) => (
              <option key={i} value={i + 1}>
                Lớp {i + 1}
              </option>
            ))}
          </select>
        </label>
        <label>
          Trạng thái
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(0);
            }}
          >
            <option value="">Tất cả trạng thái</option>
            <option value="published">Đang mở</option>
            <option value="draft">Bản nháp</option>
            <option value="archived">Đã ẩn</option>
          </select>
        </label>
      </div>
      {notice ? (
        <p className="pd-notice" role="status">
          {notice}
        </p>
      ) : null}
      <div className={`pd-workspace${editing ? " is-editing" : ""}`}>
        <div className="pd-list">
          {loading ? (
            <p role="status">Đang tải kho đề…</p>
          ) : (
            <>
              <div className="pd-table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Tên {kind === "exam" ? "đề" : "học liệu"}</th>
                      <th>Khối</th>
                      <th>Trạng thái</th>
                      <th>Thao tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((d) => (
                      <tr
                        key={d.id}
                        className={editing?.id === d.id ? "is-selected" : ""}
                      >
                        <th scope="row">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => {
                              void open(d);
                            }}
                          >
                            {d.title}
                          </button>
                          {d.storage_path ? (
                            <small>PDF / ảnh đính kèm</small>
                          ) : null}
                        </th>
                        <td>{d.grade ? `Lớp ${d.grade}` : "Mọi khối"}</td>
                        <td>
                          <span className={`pd-status ${d.status}`}>
                            {statusLabel[d.status]}
                          </span>
                        </td>
                        <td>
                          <div className="pd-row-actions">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => {
                                void open(d);
                              }}
                            >
                              Xem / Sửa
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => {
                                void changeStatus(d);
                              }}
                            >
                              {d.status === "published" ? "Ẩn" : "Mở"}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {!visible.length ? (
                <p className="pd-empty">
                  {documents.length
                    ? "Không có đề khớp bộ lọc. Thử đổi khối hoặc tên đề."
                    : "Chưa có đề. Bấm Thêm đề mới để bắt đầu."}
                </p>
              ) : null}
              <div className="pd-pagination">
                <span>
                  {visible.length} {kind === "exam" ? "đề" : "học liệu"} · Trang{" "}
                  {currentPage + 1}/
                  {Math.max(1, Math.ceil(visible.length / 12))}
                </span>
                <button
                  type="button"
                  disabled={currentPage === 0}
                  onClick={() => setPage(currentPage - 1)}
                >
                  Trước
                </button>
                <button
                  type="button"
                  disabled={(currentPage + 1) * 12 >= visible.length}
                  onClick={() => setPage(currentPage + 1)}
                >
                  Sau
                </button>
              </div>
            </>
          )}
        </div>
        {editing ? (
          <form
            className="pd-editor"
            key={`${editing.id || "new"}:${editorVersion}`}
            onSubmit={save}
            onChange={() => setDirty(true)}
          >
            <div className="pd-editor-head">
              <h3>{editing.id ? "Sửa học liệu" : "Tạo học liệu mới"}</h3>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  if (mayDiscard()) {
                    setDirty(false);
                    setEditing(null);
                  }
                }}
              >
                Đóng
              </button>
            </div>
            <fieldset disabled={busy}>
              <input name="id" type="hidden" value={editing.id || ""} />
              <input name="agent_id" type="hidden" value={agentId} />
              <input name="kind" type="hidden" value={editing.kind || kind} />
              <label>
                Tên {editing.kind === "reference" ? "học liệu" : "đề"}
                <input
                  autoFocus
                  name="title"
                  required
                  maxLength={180}
                  defaultValue={editing.title || ""}
                  placeholder="Ví dụ: Ôn phép nhân · Lớp 3"
                />
              </label>
              <div className="ta-grid">
                <label>
                  Khối lớp
                  <select name="grade" defaultValue={editing.grade || ""}>
                    <option value="">Mọi khối</option>
                    {Array.from({ length: 12 }, (_, i) => (
                      <option key={i} value={i + 1}>
                        Lớp {i + 1}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Trạng thái
                  <select
                    name="status"
                    defaultValue={editing.status || "draft"}
                  >
                    <option value="draft">Bản nháp</option>
                    <option value="published">Đang mở</option>
                    <option value="archived">Đã ẩn</option>
                  </select>
                </label>
              </div>
              <label>
                Nội dung
                <textarea
                  name="content"
                  required={(editing.kind || kind) === "reference"}
                  rows={12}
                  maxLength={40000}
                  value={draftContent}
                  onChange={(e) => setDraftContent(e.target.value)}
                  placeholder="Câu 1. …\nA. …\nB. …\nC. …\nD. …"
                />
              </label>
              <div className="pd-editor-actions">
                <button type="button" onClick={() => setPreview((v) => !v)}>
                  {preview ? "Ẩn xem trước" : "Xem trước nội dung"}
                </button>
                {editing.fileUrl ? (
                  <a
                    href={editing.fileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Mở tệp hiện tại
                  </a>
                ) : null}
              </div>
              {preview ? (
                <div className="pd-preview">
                  <strong>
                    {(editing.kind || kind) === "reference"
                      ? "Học liệu riêng cho AI"
                      : "Nội dung đề cho học sinh"}
                  </strong>
                  <p>{draftContent || "Chưa nhập nội dung."}</p>
                </div>
              ) : null}
              {(editing.kind || kind) === "reference" ? (
                <p className="ta-help">
                  AI tra cứu văn bản ở trên. Học sinh không thấy học liệu riêng
                  này trong kho đề.
                </p>
              ) : (
                <label>
                  {editing.storage_path
                    ? "Thay tệp đính kèm"
                    : "Đính kèm PDF hoặc ảnh (không bắt buộc)"}
                  <input
                    name="file"
                    type="file"
                    accept="application/pdf,image/png,image/jpeg,image/webp"
                  />
                </label>
              )}
              <small>
                {(editing.kind || kind) === "exam"
                  ? "Nhận PDF, PNG, JPG hoặc WEBP. Đề văn bản không cần tải tệp."
                  : "Nội dung tối đa 40.000 ký tự."}
              </small>
              <button className="ta-primary" type="submit">
                {busy ? "Đang lưu…" : "Lưu học liệu"}
              </button>
            </fieldset>
          </form>
        ) : null}
      </div>
    </section>
  );
}
function fold(s: string) {
  return s
    .toLocaleLowerCase("vi")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d");
}
function errorText(e: unknown) {
  return e instanceof Error ? e.message : "Chưa thực hiện được. Hãy thử lại.";
}
