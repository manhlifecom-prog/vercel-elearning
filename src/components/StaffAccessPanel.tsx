"use client";
import { FormEvent, useEffect, useRef, useState, useTransition } from "react";
import { Plus, Search, ShieldCheck, Users, X, Pencil } from "lucide-react";
import {
  listPortalAdministrators,
  setPortalAdministrator,
} from "@/app/admin/staff-actions";
type Staff = Awaited<ReturnType<typeof listPortalAdministrators>>[number];
type Role = "admin" | "manager" | "student";
const roles: Array<{ id: Role; name: string; description: string }> = [
  {
    id: "manager",
    name: "Quản lý",
    description:
      "Quản lý học sinh, khóa học và đề. Không được cấp quyền nhân sự.",
  },
  {
    id: "admin",
    name: "Quản trị viên",
    description:
      "Quản lý toàn bộ khu học, bao gồm cấp và thu hồi quyền nhân sự.",
  },
  {
    id: "student",
    name: "Học viên",
    description:
      "Chỉ sử dụng khu học. Thu hồi toàn bộ quyền quản trị và quản lý.",
  },
];
const normalize = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase();
export default function StaffAccessPanel() {
  const [staff, setStaff] = useState<Staff[]>([]),
    [loading, setLoading] = useState(true),
    [notice, setNotice] = useState(""),
    [error, setError] = useState("");
  const [query, setQuery] = useState(""),
    [roleFilter, setRoleFilter] = useState("all");
  const [editing, setEditing] = useState<{
    email: string;
    name: string;
    role: Role;
    isNew: boolean;
  } | null>(null);
  const [pending, startTransition] = useTransition();
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    let active = true;
    listPortalAdministrators()
      .then((items) => {
        if (active) setStaff(items);
      })
      .catch(() => {
        if (active)
          setError("Chưa tải được danh sách nhân sự. Vui lòng thử lại.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    const panel = dialog.current;
    if (editing && !panel?.open) panel?.showModal();
    else if (!editing && panel?.open) panel.close();
  }, [editing]);
  const visible = staff.filter(
    (person) =>
      (roleFilter === "all" || person.role === roleFilter) &&
      normalize(`${person.full_name || ""} ${person.email}`).includes(
        normalize(query.trim()),
      ),
  );
  function openEditor(person?: Staff) {
    setError("");
    setNotice("");
    setEditing(
      person
        ? {
            email: person.email,
            name: person.full_name || person.email,
            role: person.role === "admin" ? "admin" : "manager",
            isNew: false,
          }
        : { email: "", name: "", role: "manager", isNew: true },
    );
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = new FormData(event.currentTarget);
    setError("");
    startTransition(async () => {
      try {
        const result = await setPortalAdministrator({
          email: String(form.get("email")),
          role: form.get("role") as Role,
        });
        if (!result.ok) {
          setError(result.error);
          return;
        }
        setStaff(await listPortalAdministrators());
        setEditing(null);
        setNotice("Đã cập nhật quyền. Nhân sự tải lại khu học để áp dụng.");
      } catch (e) {
        setError(e instanceof Error ? e.message : "Chưa cập nhật được quyền.");
      }
    });
  }
  return (
    <section
      className="staff-workspace"
      aria-label="Danh sách nhân sự và phân quyền"
    >
      <div className="staff-toolbar">
        <div>
          <h2>
            Danh sách nhân sự {!loading ? <span>{staff.length}</span> : null}
          </h2>
          <p>Quản lý người phụ trách và quyền truy cập khu học.</p>
        </div>
        <button
          className="btn staff-add"
          type="button"
          onClick={() => openEditor()}
        >
          <Plus size={18} />
          Thêm nhân sự
        </button>
      </div>
      <div className="staff-filters">
        <label className="staff-search">
          <Search size={18} />
          <span className="staff-sr-only">Tìm nhân sự</span>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm theo tên hoặc email…"
          />
        </label>
        <label>
          <span className="staff-sr-only">Lọc theo quyền</span>
          <select
            aria-label="Lọc theo quyền"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
          >
            <option value="all">Tất cả vai trò</option>
            <option value="admin">Quản trị viên</option>
            <option value="manager">Quản lý</option>
          </select>
        </label>
        <span className="staff-result-count">
          {loading ? "Đang tải…" : `${visible.length} nhân sự`}
        </span>
      </div>
      {notice ? (
        <p className="staff-notice" role="status">
          {notice}
        </p>
      ) : null}
      {error && !editing ? (
        <p className="staff-error" role="alert">
          {error}
        </p>
      ) : null}
      <div className="staff-table-scroll">
        <table className="staff-table">
          <thead>
            <tr>
              <th>Nhân sự</th>
              <th>Vai trò</th>
              <th>Trạng thái</th>
              <th>
                <span className="staff-sr-only">Thao tác</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={4}>
                  <p role="status">Đang tải danh sách nhân sự…</p>
                </td>
              </tr>
            ) : visible.length ? (
              visible.map((person) => (
                <tr key={person.id}>
                  <td>
                    <div className="staff-person">
                      <span className="staff-avatar" aria-hidden="true">
                        {(person.full_name || person.email)
                          .split(/\s+/)
                          .map((part: string) => part[0])
                          .slice(-2)
                          .join("")
                          .toUpperCase()}
                      </span>
                      <div>
                        <strong>{person.full_name || person.email}</strong>
                        <span>{person.email}</span>
                      </div>
                    </div>
                  </td>
                  <td>
                    <span className={`staff-role staff-role-${person.role}`}>
                      {person.role === "admin" ? (
                        <ShieldCheck size={14} />
                      ) : (
                        <Users size={14} />
                      )}{" "}
                      {person.role === "admin" ? "Quản trị viên" : "Quản lý"}
                    </span>
                  </td>
                  <td>
                    <span
                      className={`staff-status${person.status === "active" ? " active" : ""}`}
                    >
                      <i />
                      {person.status === "active" ? "Hoạt động" : "Tạm khóa"}
                    </span>
                  </td>
                  <td>
                    <button
                      className="staff-edit"
                      type="button"
                      aria-label={`Sửa quyền ${person.full_name || person.email}`}
                      onClick={() => openEditor(person)}
                    >
                      <Pencil size={15} />
                      Sửa quyền
                    </button>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={4}>
                  <div className="staff-empty">
                    <Users size={28} />
                    <strong>
                      {staff.length
                        ? "Không tìm thấy nhân sự"
                        : "Chưa có nhân sự"}
                    </strong>
                    <p>
                      {staff.length
                        ? "Thử tên, email hoặc vai trò khác."
                        : "Thêm người phụ trách để bắt đầu quản lý khu học."}
                    </p>
                    {query || roleFilter !== "all" ? (
                      <button
                        type="button"
                        onClick={() => {
                          setQuery("");
                          setRoleFilter("all");
                        }}
                      >
                        Xóa bộ lọc
                      </button>
                    ) : null}
                  </div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <div className="staff-permission-guide">
        <ShieldCheck size={18} />
        <p>
          <strong>Quản trị viên</strong> có toàn quyền và được phân quyền nhân
          sự. <strong>Quản lý</strong> chỉ quản lý học sinh, khóa học và đề.
        </p>
      </div>
      <details className="staff-handoff">
        <summary>Hướng dẫn bàn giao cho Thầy Vinh</summary>
        <p>
          Thêm người phụ trách bằng tài khoản riêng. Kiểm tra người nhận đăng
          nhập và dùng được quyền mới trước khi thu hồi quyền của người bàn
          giao.
        </p>
      </details>
      <dialog
        ref={dialog}
        className="staff-dialog"
        aria-labelledby="staff-editor-title"
        onCancel={(e) => {
          if (pending) e.preventDefault();
          else setEditing(null);
        }}
        onClose={() => setEditing(null)}
      >
        {editing ? (
          <form key={`${editing.email}:${editing.isNew}`} onSubmit={submit}>
            <header>
              <div>
                <h2 id="staff-editor-title">
                  {editing.isNew ? "Thêm nhân sự" : "Cài đặt quyền"}
                </h2>
                <p>
                  {editing.isNew
                    ? "Cấp quyền cho tài khoản đã đăng nhập khu học."
                    : editing.name}
                </p>
              </div>
              <button
                type="button"
                aria-label="Đóng cài đặt quyền"
                disabled={pending}
                onClick={() => setEditing(null)}
              >
                <X size={21} />
              </button>
            </header>
            <div className="staff-dialog-body">
              <label className="field">
                <span>Email nhân sự</span>
                <input
                  name="email"
                  type="email"
                  required
                  readOnly={!editing.isNew}
                  defaultValue={editing.email}
                  placeholder="Email dùng để đăng nhập khu học"
                  autoComplete="off"
                />
              </label>
              {editing.isNew ? (
                <p className="staff-help">
                  Nhân sự cần đăng nhập khu học một lần bằng email này trước khi
                  được cấp quyền.
                </p>
              ) : null}
              <fieldset className="staff-role-options" disabled={pending}>
                <legend>Quyền truy cập</legend>
                {roles.map((role) => (
                  <label key={role.id}>
                    <input
                      type="radio"
                      name="role"
                      value={role.id}
                      defaultChecked={editing.role === role.id}
                      required
                    />
                    <span>
                      <strong>{role.name}</strong>
                      <small>{role.description}</small>
                    </span>
                  </label>
                ))}
              </fieldset>
              {error ? (
                <p className="staff-error" role="alert">
                  {error}
                </p>
              ) : null}
            </div>
            <footer>
              <button
                type="button"
                className="staff-cancel"
                disabled={pending}
                onClick={() => setEditing(null)}
              >
                Hủy
              </button>
              <button className="btn" disabled={pending}>
                {pending ? "Đang lưu…" : "Lưu quyền"}
              </button>
            </footer>
          </form>
        ) : null}
      </dialog>
    </section>
  );
}
