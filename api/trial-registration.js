const MAX_BODY_BYTES = 256 * 1024;
const ALLOWED_KEYS = new Set(["request_id", "source_key", "parent", "children", "tracking"]);

function isObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

module.exports = async function handler(request, response) {
  response.setHeader("Cache-Control", "no-store, max-age=0");
  response.setHeader("X-Content-Type-Options", "nosniff");
  if (request.method !== "POST") return response.status(405).json({ ok: false, error: "Method not allowed" });

  const secret = String(process.env.BIMAT_TRIAL_INGEST_SECRET || "");
  const supabaseUrl = String(process.env.BIMAT_TRIAL_SUPABASE_URL || "").replace(/\/+$/, "");
  const anonKey = String(process.env.BIMAT_TRIAL_SUPABASE_ANON_KEY || "");
  if (secret.length < 32 || !/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(supabaseUrl) || anonKey.length < 100) {
    return response.status(503).json({ ok: false, error: "Kênh đăng ký học thử chưa sẵn sàng" });
  }
  const body = isObject(request.body) ? request.body : {};
  const bodyBytes = Buffer.byteLength(JSON.stringify(body), "utf8");
  if (bodyBytes > MAX_BODY_BYTES) return response.status(413).json({ ok: false, error: "Thông tin đăng ký vượt quá dung lượng cho phép" });
  if (!isObject(body) || !Object.keys(body).every((key) => ALLOWED_KEYS.has(key))) {
    return response.status(400).json({ ok: false, error: "Cấu trúc đăng ký không hợp lệ" });
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12_000);
  try {
    const upstream = await fetch(`${supabaseUrl}/rest/v1/rpc/create_public_bimat_trial_request`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        apikey: anonKey,
        Authorization: `Bearer ${anonKey}`,
      },
      body: JSON.stringify({ payload: body, ingest_secret: secret }),
      cache: "no-store",
      signal: controller.signal,
    });
    const payload = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      const safeError = upstream.status >= 500 || upstream.status === 401 || upstream.status === 403
        ? "Hệ thống đang kết nối lại. Thông tin vẫn còn trong form."
        : String(payload.message || payload.error || "Đăng ký học thử chưa hợp lệ").slice(0, 240);
      return response.status(upstream.status).json({ ok: false, error: safeError });
    }
    return response.status(upstream.status).json({
      ok: true,
      requestId: String(payload.request_id || body.request_id || ""),
      childCount: Number(payload.child_count || 0),
      duplicate: payload.duplicate === true,
    });
  } catch (error) {
    const message = error && error.name === "AbortError"
      ? "Hệ thống đang phản hồi chậm. Thông tin vẫn còn trong form."
      : "Hệ thống đang kết nối lại. Thông tin vẫn còn trong form.";
    return response.status(502).json({ ok: false, error: message });
  } finally {
    clearTimeout(timeout);
  }
};
