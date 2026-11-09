"use client";
import { useState, type FormEvent } from "react";
import type { TeachingAgent } from "@/lib/teaching-agent-types";
export default function TeachingAgentSettings({
  agent,
  courses,
  folders,
  busy,
  onSubmit,
}: {
  agent: Partial<TeachingAgent>;
  courses: Array<{ id: string; title: string }>;
  folders: Array<{ id: string; name: string }>;
  busy: boolean;
  onSubmit: (e: FormEvent<HTMLFormElement>) => void;
}) {
  const [cycle, setCycle] = useState(agent.cycle || "day"),
    [cycleOn, setCycleOn] = useState(agent.cycle_enabled ?? false),
    [threadOn, setThreadOn] = useState(agent.conversation_enabled ?? false),
    [awayOn, setAwayOn] = useState(agent.away_enabled ?? false),
    [thinkingOn, setThinkingOn] = useState(agent.thinking_enabled ?? false),
    [practiceOn, setPracticeOn] = useState(agent.practice_enabled ?? false);
  return (
    <form onSubmit={onSubmit}>
      <fieldset disabled={busy}>
        <input type="hidden" name="id" value={agent.id || ""} />
        <h2>Thông tin giáo án AI</h2>
        <label>
          Ảnh đại diện
          <input
            type="file"
            name="avatar"
            accept="image/png,image/jpeg,image/webp"
          />
        </label>
        <p className="ta-help">PNG, JPG hoặc WEBP, tối đa 1 MB.</p>
        <label>
          Tên giáo án
          <input
            name="name"
            required
            maxLength={120}
            defaultValue={agent.name}
          />
        </label>
        <label>
          Mô tả và thao tác để bắt đầu
          <textarea
            name="description"
            rows={3}
            maxLength={2000}
            defaultValue={agent.description}
          />
        </label>
        <label>
          Nội dung mở đầu trong chat
          <textarea
            name="greeting"
            rows={2}
            maxLength={2000}
            defaultValue={agent.greeting}
          />
        </label>
        <label>
          Bộ chỉ dẫn riêng
          <textarea
            name="instructions"
            rows={12}
            maxLength={20000}
            defaultValue={agent.instructions}
          />
        </label>
        <p className="ta-help">
          Bộ prompt riêng quyết định cách dạy và trình tự của giáo án. Học sinh
          không xem hoặc sửa được bộ chỉ dẫn này.
        </p>
        <label className="ta-check">
          <input
            type="checkbox"
            name="free_access"
            defaultChecked={agent.free_access}
          />
          Free cho tất cả tài khoản
        </label>
        <p className="ta-help">
          Bật để mọi tài khoản học đang hoạt động được vào. Khi tắt, chỉ tài
          khoản được cấp quyền hoặc có khóa học phù hợp được vào.
        </p>
        <fieldset className="ta-course-options">
          <legend>Cấp quyền theo khóa học</legend>
          {courses.map((c) => (
            <label key={c.id} className="ta-check">
              <input
                type="checkbox"
                name="required_course_ids"
                value={c.id}
                defaultChecked={agent.required_course_ids?.includes(c.id)}
              />
              {c.title}
            </label>
          ))}
        </fieldset>
        <label className="ta-check">
          <input
            type="checkbox"
            name="cycle_enabled"
            checked={cycleOn}
            onChange={(e) => setCycleOn(e.target.checked)}
          />
          Giới hạn số lượt trả lời theo chu kỳ
        </label>
        <div hidden={!cycleOn}>
          <div className="ta-grid">
            <label>
              Lượt cho tài khoản thường
              <input
                name="normal_limit"
                type="number"
                min={1}
                max={100000}
                defaultValue={agent.normal_limit ?? 25}
              />
            </label>
            <label>
              Lượt cho tài khoản Pro
              <input
                name="pro_limit"
                type="number"
                min={1}
                max={100000}
                defaultValue={agent.pro_limit ?? 50}
              />
            </label>
          </div>
          <label>
            Nội dung hiển thị lượt còn lại
            <input
              name="quota_display_text"
              maxLength={1000}
              defaultValue={
                agent.quota_display_text || "Lượt hỏi còn lại: {number}"
              }
            />
          </label>
          <p className="ta-help">Dùng {"{number}"} để đặt vị trí số lượt.</p>
          <label>
            Reset giới hạn
            <select
              name="cycle"
              value={cycle}
              onChange={(e) =>
                setCycle(e.target.value as TeachingAgent["cycle"])
              }
            >
              <option value="minute">Theo phút</option>
              <option value="hour">Theo giờ</option>
              <option value="day">Theo ngày</option>
              <option value="week">Theo tuần</option>
              <option value="month">Theo tháng</option>
              <option value="year">Theo năm</option>
            </select>
          </label>
          <div className="ta-grid">
            <label hidden={cycle === "minute" || cycle === "hour"}>
              Giờ reset theo giờ Việt Nam
              <input
                name="reset_hour"
                type="number"
                min={0}
                max={23}
                defaultValue={agent.reset_hour ?? 0}
              />
            </label>
            <label hidden={cycle === "minute"}>
              Phút reset
              <input
                name="reset_minute"
                type="number"
                min={0}
                max={59}
                defaultValue={agent.reset_minute ?? 0}
              />
            </label>
            <label hidden={cycle !== "week"}>
              Ngày reset trong tuần
              <select
                name="reset_weekday"
                defaultValue={agent.reset_weekday ?? 1}
              >
                {[
                  "Thứ Hai",
                  "Thứ Ba",
                  "Thứ Tư",
                  "Thứ Năm",
                  "Thứ Sáu",
                  "Thứ Bảy",
                  "Chủ nhật",
                ].map((v, i) => (
                  <option value={i + 1} key={v}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
            <label hidden={cycle !== "month" && cycle !== "year"}>
              Ngày reset trong tháng
              <input
                name="reset_monthday"
                type="number"
                min={1}
                max={31}
                defaultValue={agent.reset_monthday ?? 1}
              />
            </label>
            <label hidden={cycle !== "year"}>
              Tháng reset
              <input
                name="reset_month"
                type="number"
                min={1}
                max={12}
                defaultValue={agent.reset_month ?? 1}
              />
            </label>
          </div>
          <label>
            Nội dung thông báo khi hết lượt chu kỳ
            <textarea
              name="cycle_exhausted_text"
              maxLength={2000}
              rows={2}
              defaultValue={
                agent.cycle_exhausted_text ||
                "Con đã dùng hết lượt trong chu kỳ này. Hãy quay lại khi hạn mức được đặt lại."
              }
            />
          </label>
        </div>
        <label className="ta-check">
          <input
            type="checkbox"
            name="conversation_enabled"
            checked={threadOn}
            onChange={(e) => setThreadOn(e.target.checked)}
          />
          Giới hạn lượt AI trả lời và yêu cầu làm mới cuộc trò chuyện
        </label>
        <div hidden={!threadOn}>
          <label>
            Số lượt trả lời tối đa
            <input
              name="conversation_limit"
              type="number"
              min={1}
              max={10000}
              defaultValue={agent.conversation_limit ?? 25}
            />
          </label>
          <label>
            Nội dung thông báo khi hết lượt
            <textarea
              name="conversation_exhausted_text"
              rows={2}
              maxLength={2000}
              defaultValue={
                agent.conversation_exhausted_text ||
                "Con đã dùng hết lượt trong cuộc trò chuyện này. Hãy bấm Làm mới để học tiếp."
              }
            />
          </label>
        </div>
        <label className="ta-check">
          <input
            type="checkbox"
            name="away_enabled"
            checked={awayOn}
            onChange={(e) => setAwayOn(e.target.checked)}
          />
          Cảnh báo khi chuyển tab hoặc cửa sổ
        </label>
        <div hidden={!awayOn}>
          <label>
            Thời gian trước khi cảnh báo hiển thị theo giây
            <input
              name="away_warning_seconds"
              type="number"
              min={0}
              max={3600}
              defaultValue={agent.away_warning_seconds || 10}
            />
          </label>
          <p className="ta-help">
            Đặt 0 để hiện ngay khi rời tab. Nội dung được lưu trong lịch sử
            chat; đây là tín hiệu trình duyệt, không tự kết luận gian lận.
          </p>
          <label>
            Nội dung cảnh báo
            <input
              name="away_warning_text"
              maxLength={1000}
              defaultValue={
                agent.away_warning_text ||
                "Con hãy quay lại phần học để tiếp tục nhé."
              }
            />
          </label>
        </div>
        <label className="ta-check">
          <input
            type="checkbox"
            name="thinking_enabled"
            checked={thinkingOn}
            onChange={(e) => setThinkingOn(e.target.checked)}
          />
          Giới hạn thời gian suy nghĩ hoặc trả lời mỗi câu
        </label>
        <div hidden={!thinkingOn}>
          <div className="ta-grid">
            <label>
              Thời gian lượt đầu tiên theo giây
              <input
                name="thinking_seconds"
                type="number"
                min={1}
                max={3600}
                defaultValue={agent.thinking_seconds || 60}
              />
            </label>
            <label>
              Thời gian cộng thêm mỗi lượt sau theo giây
              <input
                name="extension_seconds"
                type="number"
                min={5}
                max={3600}
                defaultValue={agent.extension_seconds || 30}
              />
            </label>
          </div>
          <label>
            Nội dung thông báo khi hết thời gian suy nghĩ
            <textarea
              name="thinking_expired_text"
              rows={2}
              maxLength={2000}
              defaultValue={
                agent.thinking_expired_text ||
                "Em đã hết thời gian suy nghĩ và mất 1 lượt gia hạn; hãy trả lời ngay nhé!"
              }
            />
          </label>
          <p className="ta-help">
            Hết giờ sẽ tự hiện thông báo trong chat và tự hồi thời gian để tiếp
            tục. Số lần nhắc được lưu để AI xử lý theo bộ chỉ dẫn; không ép học
            sinh bấm nút xin gia hạn.
          </p>
        </div>
        <h2>Kho tài liệu riêng</h2>
        <label>
          Chọn folder cho giáo án
          <select
            name="material_folder_id"
            defaultValue={agent.material_folder_id || ""}
          >
            <option value="">Chưa chọn folder</option>
            {folders.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Hoặc tạo folder mới
          <input
            name="new_folder_name"
            maxLength={180}
            placeholder="Tên folder tài liệu của giáo án"
          />
        </label>
        <label className="ta-check">
          <input
            type="checkbox"
            name="practice_enabled"
            checked={practiceOn}
            onChange={(e) => setPracticeOn(e.target.checked)}
          />
          Luyện đề
        </label>
        <p className="ta-help">
          Khi bật, học sinh thấy nút Luyện đề trong chat. Chọn đề sẽ đưa nội
          dung đề vào chat và gửi cho AI ngay.
        </p>
        <label className="ta-check">
          <input
            type="checkbox"
            name="allow_general_knowledge"
            defaultChecked={agent.allow_general_knowledge}
          />
          Cho dùng kiến thức ngoài khi kho riêng thiếu dữ liệu
        </label>
        <label>
          Số lần nhắc spam hoặc ngoài phạm vi giáo án trong một chu kỳ
          <input
            name="off_topic_limit"
            type="number"
            min={1}
            max={100}
            defaultValue={agent.off_topic_limit ?? 3}
          />
        </label>
        <label>
          Trạng thái
          <select name="status" defaultValue={agent.status || "draft"}>
            <option value="draft">Bản nháp</option>
            <option value="published">Hoạt động</option>
            <option value="archived">Không hoạt động</option>
          </select>
        </label>
        <button className="ta-primary">
          {busy ? "Đang lưu…" : "Lưu giáo án"}
        </button>
      </fieldset>
    </form>
  );
}
