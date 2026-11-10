"use client";
import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowUpRight, BookOpen, ChartNoAxesCombined, FileText, FolderOpen, Layers, Plus, Settings2, Users } from "lucide-react";
import {
  listTeachingAgents,
  listMaterialFolders,
  listTeachingCourses,
  saveTeachingAgent,
  listPracticeDocuments,
  getPracticeDocument,
  savePracticeDocument,
  listAgentGrants,
  saveAgentGrant,
  loadAgentUsage,
} from "@/app/admin/ai/actions";
import type {
  TeachingAgent,
  PracticeDocument,
  AgentGrant,
} from "@/lib/teaching-agent-types";
import TeacherTokenTotals from "./TeacherTokenTotals";
import TeachingAgentSettings from "./TeachingAgentSettings";
const blank: Partial<TeachingAgent> = {
  name: "",
  status: "draft",
  free_access: true,
  cycle: "day",
  reset_hour: 0,
  conversation_limit: 25,
  off_topic_limit: 3,
  allow_general_knowledge: true,
  away_warning_seconds: 0,
  thinking_seconds: 0,
  extension_seconds: 30,
  max_extensions: 3,
  cycle_enabled: false,
  conversation_enabled: false,
  away_enabled: false,
  thinking_enabled: false,
  practice_enabled: false,
};
const stateLabel = {
  draft: "Bản nháp",
  published: "Đang mở",
  archived: "Đã lưu trữ",
};
export default function TeachingAgentAdmin() {
  const [tokenSummaryOpen,setTokenSummaryOpen]=useState(false);
  const [folders, setFolders] = useState<Array<{ id: string; name: string }>>(
    [],
  );
  const [courses, setCourses] = useState<Array<{ id: string; title: string }>>(
    [],
  );
  const [agents, setAgents] = useState<TeachingAgent[]>([]),
    [selected, setSelected] = useState<Partial<TeachingAgent>>(blank),
    [documents, setDocuments] = useState<PracticeDocument[]>([]),
    [document, setDocument] = useState<Partial<PracticeDocument>>({
      status: "draft",
    }),
    [grants, setGrants] = useState<AgentGrant[]>([]),
    [notice, setNotice] = useState(""),
    [busy, setBusy] = useState(false),
    [loading, setLoading] = useState(true),
    [tab, setTab] = useState<"settings" | "documents" | "access" | "usage">(
      "settings",
    ),
    [usage, setUsage] = useState<Awaited<
      ReturnType<typeof loadAgentUsage>
    > | null>(null);
  useEffect(() => {
    let live = true;
    Promise.all([
      listTeachingAgents(),
      listTeachingCourses(),
      listMaterialFolders(),
    ])
      .then(([rows, catalog, libraries]) => {
        if (live) {
          setAgents(rows);
          setCourses(catalog);
          setFolders(libraries);
        }
      })
      .catch((e) => {
        if (live) setNotice(e.message);
      })
      .finally(() => {
        if (live) setLoading(false);
      });
    return () => {
      live = false;
    };
  }, []);
  const selectedId = selected.id;
  useEffect(() => {
    let live = true;
    if (!selectedId || tab === "settings") return;
    const task =
      tab === "documents"
        ? listPracticeDocuments(selectedId).then((rows) => {
            if (live) setDocuments(rows);
          })
        : tab === "access"
          ? listAgentGrants(selectedId).then((rows) => {
              if (live) setGrants(rows);
            })
          : loadAgentUsage(selectedId).then((value) => {
              if (live) setUsage(value);
            });
    task
      .catch((e) => {
        if (live) setNotice(e.message);
      })
      .finally(() => {
        if (live) setLoading(false);
      });
    return () => {
      live = false;
    };
  }, [selectedId, tab]);
  async function submit(
    e: FormEvent<HTMLFormElement>,
    task: (f: FormData) => Promise<void>,
  ) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setNotice("");
    const form = new FormData(e.currentTarget);
    try {
      await task(form);
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Chưa lưu được.");
    } finally {
      setBusy(false);
    }
  }
  function open(agent: Partial<TeachingAgent>) {
    setSelected(agent);
    setTab("settings");
    setDocuments([]);
    setDocument({ status: "draft" });
    setNotice("");
    setLoading(false);
  }
  return (
    <div className="ta-page"><main className="ta-admin">
      <header>
        <div>
          <h1>Giáo án AI và kho đề</h1>
          <p>Tự cấu hình cách dạy, tài liệu và quyền học của từng giáo án.</p>
        </div>
        <Link className="ta-preview-link" href="/ai">Mở khu học AI <ArrowUpRight size={17}/></Link>
      </header>
      <details className="ta-token-disclosure" onToggle={e=>setTokenSummaryOpen(e.currentTarget.open)}><summary>Token đã tiêu theo giáo viên</summary>{tokenSummaryOpen ? <TeacherTokenTotals /> : null}</details>
      <div className="ta-layout">
        <aside className="ta-library">
          <h2><Layers size={20}/>Giáo án của bạn</h2>
          <button
            type="button"
            className="ta-create-button"
            disabled={busy}
            onClick={() => open({ ...blank })}
          >
            <Plus size={19}/> Tạo giáo án AI
          </button>
          {loading && !agents.length ? <p role="status">Đang tải…</p> : null}
          {!loading && !agents.length ? <div className="ta-library-empty"><BookOpen size={34}/><p>Chưa có giáo án.</p><small>Tạo giáo án đầu tiên để bắt đầu.</small></div> : null}
          {agents.map((a) => (
            <button
              key={a.id}
              disabled={busy}
              type="button"
              className={selected.id === a.id ? "selected" : ""}
              onClick={() => open(a)}
            >
              <BookOpen size={20}/><span><strong>{a.name}</strong>
              <small>{stateLabel[a.status]}</small></span>
            </button>
          ))}
        </aside>
        <section className="ta-main">
          <div className="ta-tabs">
            {(["settings", "documents", "access", "usage"] as const).map(
              (t) => (
                <button
                  key={t}
                  type="button"
                  disabled={busy}
                  aria-pressed={tab === t}
                  onClick={() => {
                    setNotice("");
                    setLoading(t !== "settings" && !!selected.id);
                    setTab(t);
                  }}
                >
                  {t === "settings" ? <Settings2 size={18}/> : t === "documents" ? <FileText size={18}/> : t === "access" ? <Users size={18}/> : <ChartNoAxesCombined size={18}/>}
                  {
                    {
                      settings: "Cấu hình",
                      documents: "Kho đề",
                      access: "Cấp quyền",
                      usage: "Sử dụng",
                    }[t]
                  }
                </button>
              ),
            )}
          </div>
          <div className="ta-editor-heading"><h2><FileText size={21}/>{selected.name || "Giáo án mới"}</h2><span className={`ta-status ta-status-${selected.status || "draft"}`}>{stateLabel[selected.status || "draft"]}</span></div>
          {notice ? (
            <p className="ta-notice" role="status">
              {notice}
            </p>
          ) : null}
          <div hidden={tab !== "settings"}>
            <TeachingAgentSettings
              key={`${selected.id || "new"}:${selected.updated_at || ""}`}
              agent={selected}
              courses={courses}
              folders={folders}
              busy={busy}
              onSubmit={(e) =>
                submit(e, async (f) => {
                  const saved = await saveTeachingAgent(f);
                  setAgents((rows) => [
                    saved,
                    ...rows.filter((r) => r.id !== saved.id),
                  ]);
                  setSelected(saved);
                  setFolders(await listMaterialFolders());
                  setNotice("Đã lưu giáo án.");
                })
              }
            />
          </div>
          {tab !== "settings" && !selected.id ? (
            <div className="ta-empty">
              <div className="ta-empty-icon"><FolderOpen size={30}/></div>
              <h2>{tab === "documents" ? "Kho đề" : tab === "access" ? "Cấp quyền" : "Sử dụng"}</h2>
              <p>
                {agents.length
                  ? "Chọn giáo án bên dưới để mở nội dung tương ứng, hoặc lưu giáo án đang tạo trước."
                  : "Bạn chưa lưu giáo án nào. Hãy nhập tên giáo án trong Cấu hình rồi bấm Lưu giáo án. Sau đó bạn có thể thêm đề vào kho riêng của giáo án."}
              </p>
              {agents.map((agent) => (
                <button
                  key={agent.id}
                  type="button"
                  onClick={() => {
                    const targetTab = tab;
                    open(agent);
                    setLoading(true);
                    setTab(targetTab);
                  }}
                >
                  Mở {agent.name}
                </button>
              ))}
              <button className="ta-primary" type="button" onClick={() => setTab("settings")}>
                Về Cấu hình để lưu giáo án
              </button>
            </div>
          ) : null}
          {tab === "documents" && selected.id ? (
            <>
              <h2>Đề của {selected.name}</h2>
              {!loading && !documents.length ? <p className="ta-empty-inline"><FolderOpen size={20}/> Kho đề đang trống. Thêm đề đầu tiên bằng biểu mẫu bên dưới.</p> : null}
              <p>
                Đề đã mở sẽ xuất hiện để học sinh chọn. Tệp PDF hoặc ảnh tối đa
                3 MB; có thể nhập đề trực tiếp bằng văn bản.
              </p>
              {loading ? (
                <p role="status">Đang tải kho đề…</p>
              ) : (
                <div className="ta-records">
                  {documents.map((row) => (
                    <button
                      type="button"
                      disabled={busy}
                      key={row.id}
                      onClick={async () => {
                        if (busy) return;
                        setBusy(true);
                        try {
                          setDocument(
                            await getPracticeDocument(selected.id!, row.id),
                          );
                        } catch (e) {
                          setNotice(
                            e instanceof Error ? e.message : "Chưa mở được đề.",
                          );
                        } finally {
                          setBusy(false);
                        }
                      }}
                    >
                      {row.title} · {stateLabel[row.status]}
                    </button>
                  ))}
                </div>
              )}
              <button
                type="button"
                disabled={busy}
                onClick={() => setDocument({ status: "draft" })}
              >
                ＋ Thêm đề
              </button>
              <form
                key={document.id || "new-document"}
                onSubmit={(e) =>
                  submit(e, async (f) => {
                    const saved = await savePracticeDocument(f);
                    setDocuments((rows) => [
                      saved,
                      ...rows.filter((r) => r.id !== saved.id),
                    ]);
                    setDocument(saved);
                    setNotice("Đã lưu đề.");
                  })
                }
              >
                <fieldset disabled={busy}>
                  <input type="hidden" name="id" value={document.id || ""} />
                  <input type="hidden" name="agent_id" value={selected.id} />
                  <label>
                    Loại học liệu
                    <select name="kind" defaultValue={document.kind || "exam"}>
                      <option value="exam">Đề để học sinh chọn</option>
                      <option value="reference">
                        Kiến thức tham khảo cho AI
                      </option>
                    </select>
                  </label>
                  <p className="ta-help">
                    Với kiến thức tham khảo, nhập nội dung văn bản để AI tìm
                    đoạn liên quan; tệp đính kèm chỉ dùng trực tiếp khi học sinh
                    chọn đề.
                  </p>
                  <label>
                    Tên đề
                    <input
                      name="title"
                      required
                      maxLength={180}
                      defaultValue={document.title}
                    />
                  </label>
                  <div className="ta-grid">
                    <label>
                      Khối lớp
                      <select name="grade" defaultValue={document.grade || ""}>
                        <option value="">Tất cả khối lớp</option>
                        {Array.from({ length: 12 }, (_, i) => (
                          <option key={i + 1} value={i + 1}>
                            Lớp {i + 1}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Trạng thái đề
                      <select name="status" defaultValue={document.status}>
                        <option value="draft">Bản nháp</option>
                        <option value="published">Đang mở</option>
                        <option value="archived">Lưu trữ</option>
                      </select>
                    </label>
                  </div>
                  <label>
                    Nội dung đề
                    <textarea
                      name="content"
                      rows={7}
                      maxLength={40000}
                      defaultValue={document.content}
                    />
                  </label>
                  <label>
                    {document.storage_path
                      ? "Thay tệp đính kèm"
                      : "Tệp đề PDF hoặc ảnh"}
                    <input
                      type="file"
                      name="file"
                      accept="application/pdf,image/png,image/jpeg,image/webp"
                    />
                  </label>
                  {document.storage_path ? (
                    <p className="ta-help">Đã có tệp đề được lưu riêng tư.</p>
                  ) : null}
                  <button className="ta-primary">
                    {busy ? "Đang lưu…" : "Lưu đề"}
                  </button>
                </fieldset>
              </form>
            </>
          ) : null}
          {tab === "access" && selected.id ? (
            <>
              <h2>Cấp quyền theo tài khoản</h2>
              <p>
                Áp dụng cho tài khoản học đã được kích hoạt. Bỏ chọn “Đang cấp
                quyền” để thu hồi; quyền từ khóa học hoặc chế độ mở vẫn áp dụng.
              </p>
              <form
                onSubmit={(e) =>
                  submit(e, async (f) => {
                    await saveAgentGrant(f);
                    setGrants(await listAgentGrants(selected.id!));
                    setNotice("Đã cập nhật quyền học.");
                  })
                }
              >
                <fieldset disabled={busy}>
                  <input type="hidden" name="agent_id" value={selected.id} />
                  <label>
                    Email tài khoản
                    <input name="email" type="email" required />
                  </label>
                  <div className="ta-grid">
                    <label>
                      Loại hạn mức
                      <select name="tier">
                        <option value="standard">Thường</option>
                        <option value="pro">Pro</option>
                      </select>
                    </label>
                    <label>
                      Ngày hết hạn tùy chọn
                      <input type="date" name="expires_at" />
                    </label>
                  </div>
                  <label className="ta-check">
                    <input type="checkbox" name="active" defaultChecked />
                    Đang cấp quyền
                  </label>
                  <button className="ta-primary">Lưu quyền</button>
                </fieldset>
              </form>
              {loading ? (
                <p role="status">Đang tải quyền…</p>
              ) : (
                <ul>
                  {grants.map((g) => (
                    <li key={g.user_id}>
                      {g.name || g.email} · {g.email} ·{" "}
                      {g.tier === "pro" ? "Pro" : "Thường"} ·{" "}
                      {g.active ? "Đã cấp" : "Đã thu hồi"}
                      {g.expires_at
                        ? ` · Hết hạn ${new Date(g.expires_at).toLocaleDateString("vi-VN")}`
                        : ""}
                    </li>
                  ))}
                </ul>
              )}
            </>
          ) : null}
          {tab === "usage" && selected.id ? (
            <>
              <h2>Sử dụng trong 30 ngày gần nhất</h2>
              {loading ? (
                <p role="status">Đang tải…</p>
              ) : usage ? (
                <>
                  <dl className="ta-metrics">
                    <div>
                      <dt>Lượt trả lời</dt>
                      <dd>{usage.completed}</dd>
                    </div>
                    <div>
                      <dt>Nhắc ngoài chủ đề</dt>
                      <dd>{usage.offTopic}</dd>
                    </div>
                    <div>
                      <dt>Token đầu vào</dt>
                      <dd>{usage.inputTokens.toLocaleString("vi-VN")}</dd>
                    </div>
                    <div>
                      <dt>Token đầu ra</dt>
                      <dd>{usage.outputTokens.toLocaleString("vi-VN")}</dd>
                    </div>
                    <div><dt>Tổng token</dt><dd>{(usage.inputTokens + usage.outputTokens).toLocaleString("vi-VN")}</dd></div>
                  </dl>
                  {usage.truncated ? (
                    <p>Đang hiển thị 5.000 yêu cầu mới nhất.</p>
                  ) : null}
                  <p>
                    Token là mức sử dụng thực tế do nhà cung cấp trả về. Chi phí
                    tiền cần đối chiếu bảng giá và hóa đơn tài khoản API.
                  </p>
                </>
              ) : null}
            </>
          ) : null}
        </section>
      </div>
    </main></div>
  );
}
