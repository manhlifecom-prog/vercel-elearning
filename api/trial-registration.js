const MAX_BODY_BYTES = 256 * 1024;
const ALLOWED_KEYS = new Set(["request_id", "source_key", "parent", "children", "tracking"]);
const CHILD_KEYS = new Set(["ordinal", "full_name", "class_or_birth_year", "goal", "child_note", "academic_note"]);
const PARENT_KEYS = new Set(["full_name", "phone", "email"]);

function isObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function headerValue(request, name) {
  const headers = request?.headers;
  if (headers && typeof headers.get === "function") return String(headers.get(name) || "");
  return String(headers?.[name] || headers?.[name.toLowerCase()] || "");
}

function invalidPayload(body) {
  if (!isObject(body) || !Object.keys(body).every((key) => ALLOWED_KEYS.has(key))) return true;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(String(body.request_id || ""))) return true;
  if (body.source_key !== "bimat_math_trial" || !isObject(body.parent) || !Object.keys(body.parent).every((key) => PARENT_KEYS.has(key))) return true;
  const parentName = String(body.parent.full_name || "").trim();
  const phone = String(body.parent.phone || "").replace(/\D/g, "");
  const email = String(body.parent.email || "").trim().toLowerCase();
  if (parentName.length < 2 || parentName.length > 160 || !/^0[35789]\d{8}$/.test(phone)) return true;
  if (email && !/^\S+@\S+\.\S+$/.test(email)) return true;
  if (!Array.isArray(body.children) || body.children.length < 1) return true;
  return body.children.some((child, index) => {
    if (!isObject(child) || !Object.keys(child).every((key) => CHILD_KEYS.has(key))) return true;
    if (Number(child.ordinal) !== index + 1) return true;
    const limits = {
      full_name: [2, 160],
      class_or_birth_year: [1, 80],
      goal: [1, 1500],
      child_note: [1, 2000],
      academic_note: [1, 2000],
    };
    return Object.entries(limits).some(([key, [min, max]]) => {
      const length = String(child[key] || "").trim().length;
      return length < min || length > max;
    });
  });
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
  if (invalidPayload(body)) {
    return response.status(400).json({ ok: false, error: "Cấu trúc đăng ký không hợp lệ" });
  }
  const idempotencyKey = headerValue(request, "idempotency-key").trim();
  if (idempotencyKey !== body.request_id) {
    return response.status(400).json({ ok: false, error: "Mã chống gửi trùng không hợp lệ" });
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
    const returnedRequestId = String(payload.request_id || body.request_id || "");
    const returnedChildCount = payload.child_count == null ? body.children.length : Number(payload.child_count);
    if (returnedRequestId !== body.request_id || returnedChildCount !== body.children.length) {
      return response.status(502).json({ ok: false, error: "Hệ thống chưa xác nhận đủ hồ sơ từng con" });
    }
    return response.status(upstream.status).json({
      ok: true,
      requestId: returnedRequestId,
      childCount: returnedChildCount,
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
