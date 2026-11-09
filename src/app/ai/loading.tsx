import "../ai-workspace.css";
export default function LoadingAi() {
  return <main className="ai-page" aria-busy="true" role="status"><header className="ai-page-header"><div><h1>Thầy Vinh AI</h1><p>Đang mở trò chuyện…</p></div></header><div className="ai-grade-picker" aria-hidden="true" style={{ height: 42, background: "#edf2ed", borderRadius: 9, maxWidth: 420 }} /><div className="ai-workspace" aria-hidden="true"><aside className="ai-conversation-rail" /><section className="ai-chat-panel"><div className="ai-chat-toolbar">Trợ lý học Toán theo khối lớp</div><div className="ai-messages" /><div /><div className="ai-composer"><textarea disabled placeholder="Nhập câu hỏi hoặc phần con chưa hiểu…" /><button disabled>…</button></div></section></div></main>;
}
