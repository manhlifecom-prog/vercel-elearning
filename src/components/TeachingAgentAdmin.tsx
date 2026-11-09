"use client";
import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  listTeachingAgents,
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
};
const stateLabel = {
  draft: "Bản nháp",
  published: "Đang mở",
  archived: "Đã lưu trữ",
};
export default function TeachingAgentAdmin() {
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
    Promise.all([listTeachingAgents(), listTeachingCourses()])
      .then(([rows, catalog]) => {
        if (live) {
          setAgents(rows);
          setCourses(catalog);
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
    <main className="ta-admin">
      <header>
        <div>
          <h1>Giáo án AI và kho đề</h1>
          <p>Tự cấu hình cách dạy, tài liệu và quyền học của từng giáo án.</p>
        </div>
        <Link href="/ai">Mở khu học AI</Link>
      </header>
      <div className="ta-layout">
        <aside>
          <button
            type="button"
            disabled={busy}
            onClick={() => open({ ...blank })}
          >
            ＋ Tạo giáo án AI
          </button>
          {loading && !agents.length ? <p role="status">Đang tải…</p> : null}
          {agents.map((a) => (
            <button
              key={a.id}
              disabled={busy}
              type="button"
              className={selected.id === a.id ? "selected" : ""}
              onClick={() => open(a)}
            >
              <strong>{a.name}</strong>
              <small>{stateLabel[a.status]}</small>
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
                  disabled={busy || (t !== "settings" && !selected.id)}
                  aria-pressed={tab === t}
                  onClick={() => {
                    setNotice("");
                    setLoading(t !== "settings");
                    setTab(t);
                  }}
                >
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
          {notice ? (
            <p className="ta-notice" role="status">
              {notice}
            </p>
          ) : null}
          {tab === "settings" ? (
            <form
              key={selected.id || "new"}
              onSubmit={(e) =>
                submit(e, async (f) => {
                  const saved = await saveTeachingAgent(f);
                  setAgents((rows) => [
                    saved,
                    ...rows.filter((r) => r.id !== saved.id),
                  ]);
                  setSelected(saved);
                  setNotice("Đã lưu giáo án.");
                })
              }
            >
              <fieldset disabled={busy}>
                <input type="hidden" name="id" value={selected.id || ""} />
                <label>
                  Tên giáo án
                  <input
                    name="name"
                    defaultValue={selected.name}
                    required
                    maxLength={120}
                  />
                </label>
                <label>
                  Mô tả cho học sinh
                  <textarea
                    name="description"
                    defaultValue={selected.description}
                    rows={2}
                    maxLength={2000}
                  />
                </label>
                <label>
                  Hướng dẫn bắt đầu
                  <textarea
                    name="greeting"
                    defaultValue={selected.greeting}
                    rows={2}
                    maxLength={2000}
                  />
                </label>
                <label>
                  Chỉ dẫn riêng cho AI
                  <textarea
                    name="instructions"
                    defaultValue={selected.instructions}
                    rows={8}
                    maxLength={20000}
                  />
                </label>
                <p className="ta-help">
                  Chỉ quản trị viên được xem và sửa chỉ dẫn này. Không nhập mật
                  khẩu hoặc thông tin bí mật.
                </p>
                <div className="ta-grid">
                  <label>
                    Trạng thái
                    <select name="status" defaultValue={selected.status}>
                      <option value="draft">Bản nháp</option>
                      <option value="published">Đang mở</option>
                      <option value="archived">Lưu trữ</option>
                    </select>
                  </label>
                  <label>
                    Chu kỳ hạn mức
                    <select name="cycle" defaultValue={selected.cycle}>
                      <option value="day">Mỗi ngày</option>
                      <option value="week">Mỗi tuần từ thứ Hai</option>
                      <option value="month">Mỗi tháng từ ngày 1</option>
                    </select>
                  </label>
                  <label>
                    Giờ đặt lại theo giờ Việt Nam
                    <input
                      type="number"
                      name="reset_hour"
                      min={0}
                      max={23}
                      defaultValue={selected.reset_hour}
                    />
                  </label>
                  <label>
                    Lượt tài khoản thường
                    <input
                      type="number"
                      name="normal_limit"
                      min={1}
                      max={100000}
                      defaultValue={selected.normal_limit ?? ""}
                      placeholder="Trống là không giới hạn"
                    />
                  </label>
                  <label>
                    Lượt tài khoản Pro
                    <input
                      type="number"
                      name="pro_limit"
                      min={1}
                      max={100000}
                      defaultValue={selected.pro_limit ?? ""}
                      placeholder="Trống là không giới hạn"
                    />
                  </label>
                  <label>
                    Lượt AI trả lời mỗi hội thoại
                    <input
                      type="number"
                      name="conversation_limit"
                      min={1}
                      max={10000}
                      defaultValue={selected.conversation_limit ?? ""}
                    />
                  </label>
                  <label>
                    Số lần nhắc ngoài chủ đề mỗi chu kỳ
                    <input
                      type="number"
                      name="off_topic_limit"
                      min={1}
                      max={100}
                      defaultValue={selected.off_topic_limit ?? ""}
                    />
                  </label>
                </div>
                <label className="ta-check">
                  <input
                    type="checkbox"
                    name="free_access"
                    defaultChecked={selected.free_access}
                  />{" "}
                  Mọi tài khoản học đang hoạt động được vào
                </label>
                <fieldset className="ta-course-options">
                  <legend>Hoặc mở theo khóa học</legend>
                  {courses.length ? (
                    courses.map((course) => (
                      <label className="ta-check" key={course.id}>
                        <input
                          type="checkbox"
                          name="required_course_ids"
                          value={course.id}
                          defaultChecked={selected.required_course_ids?.includes(
                            course.id,
                          )}
                        />
                        {course.title}
                      </label>
                    ))
                  ) : (
                    <p>
                      Chưa có khóa học đang mở. Có thể cấp quyền từng tài khoản
                      ở mục Cấp quyền.
                    </p>
                  )}
                </fieldset>
                <p className="ta-help">
                  Khi tắt mở cho mọi tài khoản, học sinh cần được cấp quyền bên
                  dưới hoặc có khóa học trong danh sách này. Pro được cấp riêng
                  hoặc theo khóa học tương ứng.
                </p>
                <label className="ta-check">
                  <input
                    type="checkbox"
                    name="allow_general_knowledge"
                    defaultChecked={selected.allow_general_knowledge}
                  />{" "}
                  Cho phép dùng kiến thức chung khi đề chưa đủ dữ liệu
                </label>
                <h2>Nhắc trong lúc luyện tập</h2>
                <div className="ta-grid">
                  <label>
                    Nhắc sau khi rời tab bao nhiêu giây
                    <input
                      name="away_warning_seconds"
                      type="number"
                      min={0}
                      max={3600}
                      defaultValue={selected.away_warning_seconds || 0}
                    />
                  </label>
                  <label>
                    Thời gian suy nghĩ ban đầu theo giây
                    <input
                      name="thinking_seconds"
                      type="number"
                      min={0}
                      max={3600}
                      defaultValue={selected.thinking_seconds || 0}
                    />
                  </label>
                  <label>
                    Giây cộng thêm mỗi lần gia hạn
                    <input
                      name="extension_seconds"
                      type="number"
                      min={5}
                      max={3600}
                      defaultValue={selected.extension_seconds || 30}
                    />
                  </label>
                  <label>
                    Số lần được gia hạn
                    <input
                      name="max_extensions"
                      type="number"
                      min={0}
                      max={100}
                      defaultValue={selected.max_extensions ?? 3}
                    />
                  </label>
                </div>
                <label>
                  Nội dung nhắc quay lại học
                  <input
                    name="away_warning_text"
                    maxLength={1000}
                    defaultValue={
                      selected.away_warning_text ||
                      "Con hãy quay lại phần học để tiếp tục nhé."
                    }
                  />
                </label>
                <p className="ta-help">
                  Đặt thời gian bằng 0 để tắt. Tín hiệu rời tab chỉ dùng nhắc
                  học, không kết luận gian lận.
                </p>
                <p className="ta-help">
                  Để trống ô hạn mức nếu muốn không giới hạn. Hội thoại mới vẫn
                  dùng chung hạn mức theo chu kỳ.
                </p>
                <button className="ta-primary">
                  {busy ? "Đang lưu…" : "Lưu giáo án"}
                </button>
              </fieldset>
            </form>
          ) : null}
          {tab === "documents" ? (
            <>
              <h2>Đề của {selected.name}</h2>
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
          {tab === "access" ? (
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
          {tab === "usage" ? (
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
    </main>
  );
}
