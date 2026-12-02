"use client";
import Image from "next/image";
import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowDownToLine,
  CheckCircle2,
  Copy,
  ExternalLink,
  RefreshCw,
  Wallet,
  X,
} from "lucide-react";
import {
  createAiPayment,
  loadAiBilling,
  readAiPayment,
} from "@/app/admin/billing/actions";
type Billing = Awaited<ReturnType<typeof loadAiBilling>>;
type Payment = Awaited<ReturnType<typeof createAiPayment>>;
const vnd = (n: number) => n.toLocaleString("vi-VN") + "đ";
const usd = (nano: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 4,
    maximumFractionDigits: 6,
  }).format(nano / 1e9);
const date = (value: string) =>
  new Date(value).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" });
export default function AiBillingPanel() {
  const [data, setData] = useState<Billing | null>(null),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(true),
    [pending, setPending] = useState(false),
    [payment, setPayment] = useState<Payment | null>(null),
    [paid, setPaid] = useState(false),
    [expired, setExpired] = useState(false),
    [copied, setCopied] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const refresh = useCallback(async () => {
    try {
      setData(await loadAiBilling());
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Chưa tải được dữ liệu.");
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    let active = true;
    loadAiBilling()
      .then((value) => {
        if (active) setData(value);
      })
      .catch((e) => {
        if (active)
          setError(e instanceof Error ? e.message : "Chưa tải được dữ liệu.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    const element = dialog.current;
    if (payment && !element?.open) element?.showModal();
    else if (!payment && element?.open) element.close();
  }, [payment]);
  useEffect(() => {
    if (!payment || paid || expired) return;
    let active = true;
    let polling = false;
    const id = setInterval(async () => {
      if (Date.now() > Date.parse(payment.expires_at)) {
        setExpired(true);
        return;
      }
      if (document.hidden || polling) return;
      polling = true;
      try {
        const result = await readAiPayment(payment.id);
        if (active && result.status === "paid") {
          setPaid(true);
          void refresh();
        }
      } catch {
        /* Keep the transfer pending until a verified webhook arrives. */
      } finally {
        polling = false;
      }
    }, 5000);
    return () => {
      active = false;
      clearInterval(id);
    };
  }, [payment, paid, expired, refresh]);
  async function startPayment(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending) return;
    const form = new FormData(e.currentTarget);
    setPending(true);
    setError("");
    try {
      setPaid(false);
      setExpired(false);
      setCopied("");
      setPayment(await createAiPayment(form));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Chưa tạo được thanh toán.");
    } finally {
      setPending(false);
    }
  }
  async function copy(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(`Đã sao chép ${label}.`);
    } catch {
      setCopied("Anh có thể chọn và sao chép thông tin bên dưới.");
    }
  }
  const available = data
    ? Number(data.wallet.balance_nano_usd) -
      Number(data.wallet.reserved_nano_usd)
    : 0;
  const cost =
    data?.teachers.reduce((sum, r) => sum + Number(r.cost_nano_usd), 0) || 0;
  const input =
    data?.teachers.reduce((sum, r) => sum + Number(r.input_tokens), 0) || 0;
  const output =
    data?.teachers.reduce((sum, r) => sum + Number(r.output_tokens), 0) || 0;
  const bank = data?.settings;
  const qr =
    payment && bank
      ? `https://img.vietqr.io/image/${bank.bank_code}-${bank.account_number}-compact2.png?amount=${payment.amount_vnd}&addInfo=${encodeURIComponent(payment.payment_code)}&accountName=${encodeURIComponent(bank.account_name)}`
      : "";
  return (
    <main className="billing-page">
      <header className="billing-heading">
        <div>
          <h1>Ngân sách AI & thanh toán</h1>
          <p>
            Token theo giáo viên, chi phí theo giá gốc và chuyển khoản nạp trước
            cho Mạnh.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setLoading(true);
            void refresh();
          }}
          disabled={loading}
        >
          <RefreshCw size={16} />
          Làm mới
        </button>
      </header>
      {error ? (
        <p className="billing-error" role="alert">
          {error}
        </p>
      ) : null}
      {!data ? (
        <p role="status">
          {loading
            ? "Đang tải ngân sách…"
            : "Dữ liệu chưa sẵn sàng. Anh bấm Làm mới để thử lại."}
        </p>
      ) : (
        <>
          <div className="billing-metrics">
            <section>
              <span>Ngân sách AI khả dụng</span>
              <strong>{usd(available)}</strong>
              <small>
                {data.settings.enabled
                  ? "Đã bật nạp trước"
                  : "Nạp lần đầu để kích hoạt ngân sách"}
              </small>
              {Number(data.wallet.reserved_nano_usd) > 0 ? (
                <small>
                  Đang tạm giữ cho lượt xử lý:{" "}
                  {usd(Number(data.wallet.reserved_nano_usd))}
                </small>
              ) : null}
            </section>
            <section>
              <span>Tổng chi phí AI đã dùng</span>
              <strong>{data.historicalEstimate.requests ? "≈ " : ""}{usd(cost)}</strong>
              {data.exchangeQuote ? (
                <small>
                  ≈ {vnd(Math.round((cost / 1e9) * data.exchangeQuote.rate))}
                  {" · "}Tỷ giá Vietcombank {data.exchangeQuote.rate.toLocaleString("vi-VN")}đ/USD
                </small>
              ) : <small>Chưa lấy được tỷ giá quy đổi VND.</small>}
              <small>
                Tất cả giáo viên · {(input + output).toLocaleString("vi-VN")} token · Không cộng phí dịch vụ AI
              </small>
              {data.historicalEstimate.requests > 0 ? (
                <small>
                  Chính xác: {usd(cost - data.historicalEstimate.costNanoUsd)} · Ước tính {data.historicalEstimate.requests} lượt cũ: {usd(data.historicalEstimate.costNanoUsd)}
                </small>
              ) : null}
            </section>
            <section>
              <span>Lưu dữ liệu & xuất bản web</span>
              <strong>
                1.000.000đ <em>/ năm</em>
              </strong>
              <small>
                {data.settings.hosting_expires_at
                  ? `Đã thanh toán đến ${new Date(data.settings.hosting_expires_at).toLocaleDateString("vi-VN")}`
                  : "Chưa thanh toán phí năm"}
              </small>
            </section>
          </div>
          <div className="billing-payment-grid">
            <section className="billing-card">
              <h2>
                <Wallet size={21} />
                Nạp ngân sách AI
              </h2>
              <p>
                Tiền nạp quy đổi sang USD theo tỷ giá bán Vietcombank hiển thị
                trước khi chuyển khoản. Mỗi lượt trừ đúng chi phí usage theo chế
                độ API đã chạy.
              </p>
              <form onSubmit={startPayment}>
                <input type="hidden" name="purpose" value="ai_topup" />
                <label>
                  Số tiền nạp (VND) · Tối thiểu 1.000.000đ
                  <input
                    name="amount"
                    type="number"
                    min={1000000}
                    max={100000000}
                    step={1}
                    required
                    defaultValue={1000000}
                  />
                </label>
                <button className="btn" disabled={pending}>
                  {pending ? "Đang chuẩn bị…" : "Tạo mã chuyển khoản"}
                </button>
              </form>
              <small>
                SePay xác nhận tiền vào rồi mới cộng ngân sách. Khi hết ngân
                sách, AI tạm dừng lượt mới.
              </small>
            </section>
            <section className="billing-card">
              <h2>
                <ArrowDownToLine size={21} />
                Phí web hằng năm
              </h2>
              <div className="billing-annual-price">
                1.000.000đ<span> / năm</span>
              </div>
              <p>
                Lưu dữ liệu và xuất bản web. Tách riêng với ngân sách AI, không
                tính theo token.
              </p>
              <form onSubmit={startPayment}>
                <input type="hidden" name="purpose" value="annual_hosting" />
                <button className="btn billing-secondary" disabled={pending}>
                  Thanh toán / gia hạn một năm
                </button>
              </form>
              <small>
                Thời hạn bắt đầu khi xác nhận thanh toán; gia hạn cộng thêm một
                năm vào thời hạn hiện tại.
              </small>
            </section>
          </div>
          <section className="billing-card billing-usage">
            <div className="billing-section-head">
              <div>
                <h2>Token & chi phí theo giáo viên</h2>
                <p>
                  {data.historicalEstimate.requests > 0
                    ? "Đã bổ sung lượt cũ: token thực tế, chi phí ước tính theo giá Standard, chưa điều chỉnh cache, Fast/Flex và phí công cụ. Khoản ước tính không trừ vào ví."
                    : `Chi phí chính xác ghi nhận từ ${date(data.settings.created_at)}.`}
                </p>
              </div>
            </div>
            <div className="billing-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Giáo viên</th>
                    <th>Token vào</th>
                    <th>Token ra</th>
                    <th>Tổng token</th>
                    <th>Chi phí API</th>
                    <th>Đã trừ ngân sách</th>
                  </tr>
                </thead>
                <tbody>
                  {data.teachers.length ? (
                    data.teachers.map((r) => (
                      <tr key={r.id}>
                        <th scope="row">{r.name}</th>
                        <td>
                          {Number(r.input_tokens).toLocaleString("vi-VN")}
                        </td>
                        <td>
                          {Number(r.output_tokens).toLocaleString("vi-VN")}
                        </td>
                        <td>
                          {Number(r.total_tokens).toLocaleString("vi-VN")}
                        </td>
                        <td>{usd(Number(r.cost_nano_usd))}</td>
                        <td>{usd(Number(r.charged_nano_usd))}</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={6}>
                        Chưa có lượt AI được ghi nhận trong kỳ này.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <details className="billing-pricing">
              <summary>Xem bảng giá gốc và cách tính</summary>
              <p>
                GPT‑6 Luna · USD / 1 triệu token. Áp dụng chế độ API thực tế trả
                về; không cộng phần trăm phí dịch vụ.
              </p>
              <table>
                <thead>
                  <tr>
                    <th>Loại token</th>
                    <th>Standard</th>
                    <th>Fast</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>Đầu vào thường</td>
                    <td>$0,10</td>
                    <td>$0,20</td>
                  </tr>
                  <tr>
                    <td>Đọc cache</td>
                    <td>$0,01</td>
                    <td>$0,02</td>
                  </tr>
                  <tr>
                    <td>Ghi cache 30 phút</td>
                    <td>$0,125</td>
                    <td>$0,25</td>
                  </tr>
                  <tr>
                    <td>Ghi cache 12 giờ</td>
                    <td>$0,25</td>
                    <td>$0,50</td>
                  </tr>
                  <tr>
                    <td>Đầu ra, gồm token suy luận</td>
                    <td>$0,50</td>
                    <td>$1,00</td>
                  </tr>
                </tbody>
              </table>
              <p>
                Không tính trùng token cache. Nếu có truy xuất học liệu, phí
                File Search được cộng theo số lần gọi thực tế. Ngữ cảnh trên
                272.000 token áp dụng hệ số giá gốc của OpenAI.
              </p>
              <a
                href="https://developers.openai.com/api/docs/models/gpt-6-luna"
                target="_blank"
                rel="noreferrer"
              >
                Bảng giá OpenAI <ExternalLink size={13} />
              </a>
            </details>
          </section>
          <section className="billing-card">
            <h2>Lịch sử thanh toán</h2>
            <div className="billing-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Thời gian</th>
                    <th>Nội dung</th>
                    <th>Số tiền</th>
                    <th>Mã chuyển khoản</th>
                    <th>Trạng thái</th>
                  </tr>
                </thead>
                <tbody>
                  {data.payments.length ? (
                    data.payments.map((p) => (
                      <tr key={p.id}>
                        <td>{date(p.created_at)}</td>
                        <td>
                          {p.purpose === "ai_topup"
                            ? "Nạp ngân sách AI"
                            : "Phí web một năm"}
                        </td>
                        <td>{vnd(p.amount_vnd)}</td>
                        <td>
                          <code>{p.payment_code}</code>
                        </td>
                        <td>
                          <span
                            className={`billing-payment-state ${p.status === "paid" ? "paid" : ""}`}
                          >
                            {p.status === "paid"
                              ? "Đã xác nhận"
                              : data.loadedAt > Date.parse(p.expires_at)
                                ? "Hết hạn"
                                : "Chờ chuyển khoản"}
                          </span>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={5}>Chưa có yêu cầu thanh toán.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
      <dialog
        ref={dialog}
        className="billing-dialog"
        aria-labelledby="billing-pay-title"
        onClose={() => setPayment(null)}
      >
        {payment && bank ? (
          <>
            <header>
              <h2 id="billing-pay-title">
                {paid
                  ? "Đã nhận thanh toán"
                  : payment.purpose === "ai_topup"
                    ? "Chuyển khoản nạp AI"
                    : "Thanh toán phí web một năm"}
              </h2>
              <button
                type="button"
                aria-label="Đóng thanh toán"
                onClick={() => setPayment(null)}
              >
                <X size={21} />
              </button>
            </header>
            <div className="billing-dialog-body">
              {paid ? (
                <div className="billing-paid">
                  <CheckCircle2 size={48} />
                  <strong>SePay đã xác nhận tiền vào</strong>
                  <p>
                    {payment.purpose === "ai_topup"
                      ? "Ngân sách AI đã được cập nhật."
                      : "Thời hạn sử dụng web đã được gia hạn."}
                  </p>
                </div>
              ) : (
                <>
                  <p className="billing-transfer-amount">
                    {vnd(payment.amount_vnd)}
                  </p>
                  {!expired ? (
                    <Image
                      unoptimized
                      width={255}
                      height={320}
                      className="billing-qr"
                      src={qr}
                      alt="Mã QR chuyển khoản cho Mạnh"
                    />
                  ) : null}
                  <dl>
                    <div>
                      <dt>Ngân hàng</dt>
                      <dd>MB Bank</dd>
                    </div>
                    <div>
                      <dt>Chủ tài khoản</dt>
                      <dd>{bank.account_name}</dd>
                    </div>
                    <div>
                      <dt>Số tài khoản</dt>
                      <dd>
                        {bank.account_number}
                        <button
                          aria-label="Sao chép số tài khoản"
                          onClick={() =>
                            void copy(bank.account_number, "số tài khoản")
                          }
                        >
                          <Copy size={14} />
                        </button>
                      </dd>
                    </div>
                    <div>
                      <dt>Nội dung</dt>
                      <dd>
                        {payment.payment_code}
                        <button
                          aria-label="Sao chép nội dung chuyển khoản"
                          onClick={() =>
                            void copy(payment.payment_code, "nội dung")
                          }
                        >
                          <Copy size={14} />
                        </button>
                      </dd>
                    </div>
                  </dl>
                  {payment.purpose === "ai_topup" ? (
                    <p className="billing-fx">
                      Ngân sách được cộng:{" "}
                      <strong>{usd(Number(payment.credit_nano_usd))}</strong>
                      <br />
                      Tỷ giá:{" "}
                      {Number(payment.fx_vnd_per_usd).toLocaleString(
                        "vi-VN",
                      )}{" "}
                      VND/USD · Vietcombank
                      {payment.fx_at ? ` · ${date(payment.fx_at)}` : ""}
                    </p>
                  ) : null}
                  <p className="billing-waiting" role="status">
                    {expired
                      ? "Mã đã hết hạn. Anh đóng cửa sổ này và tạo mã mới trước khi chuyển khoản."
                      : "Đang chờ SePay xác nhận. Chuyển đúng số tiền và nội dung trên."}
                  </p>
                  <small>Mã có hiệu lực đến {date(payment.expires_at)}.</small>
                </>
              )}
              {copied ? <p role="status">{copied}</p> : null}
            </div>
          </>
        ) : null}
      </dialog>
    </main>
  );
}
