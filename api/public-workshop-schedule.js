const WEEKDAY_LABELS = ["Chủ nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"];

function vietnamParts(date) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "short",
  }).formatToParts(date).reduce((result, part) => {
    if (part.type !== "literal") result[part.type] = part.value;
    return result;
  }, {});
}

function nextOccurrence(schedule, now = new Date()) {
  const parts = vietnamParts(now);
  const weekdayMap = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  const currentWeekday = weekdayMap[parts.weekday];
  const weekday = Number(schedule.weekday);
  const startTime = String(schedule.startTime || "");
  if (!Number.isInteger(currentWeekday) || !Number.isInteger(weekday) || weekday < 0 || weekday > 6) return null;
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(startTime)) return null;
  let addDays = (weekday - currentWeekday + 7) % 7;
  const todayStart = Date.parse(`${parts.year}-${parts.month}-${parts.day}T${startTime}:00+07:00`);
  if (addDays === 0 && todayStart <= now.getTime()) addDays = 7;
  const localNoon = new Date(`${parts.year}-${parts.month}-${parts.day}T12:00:00+07:00`);
  localNoon.setDate(localNoon.getDate() + addDays);
  const dateParts = vietnamParts(localNoon);
  const dateKey = `${dateParts.year}-${dateParts.month}-${dateParts.day}`;
  return {
    dateLabel: `${dateParts.day}/${dateParts.month}/${dateParts.year}`,
    name: String(schedule.name || "Hội thảo Toán Sơ Đồ").slice(0, 80),
    scheduleId: String(schedule.id || "workshop").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 80),
    startTime,
    startsAt: `${dateKey}T${startTime}:00+07:00`,
    weekday,
    weekdayLabel: WEEKDAY_LABELS[weekday] || "Hội thảo",
  };
}

module.exports = async function handler(_request, response) {
  response.setHeader("Cache-Control", "public, s-maxage=15, stale-while-revalidate=30");
  response.setHeader("X-Content-Type-Options", "nosniff");
  const schedulerUrl = String(process.env.ZALO_SCHEDULER_URL || "").replace(/\/+$/, "");
  const schedulerKey = String(process.env.ZALO_SCHEDULER_API_KEY || "");
  if (!schedulerUrl || !schedulerKey) {
    response.status(503).json({ ok: false, error: "Scheduler chưa được cấu hình" });
    return;
  }
  try {
    const schedulerResponse = await fetch(`${schedulerUrl}/zalo-group-rotation`, {
      headers: { "x-api-key": schedulerKey, Accept: "application/json" },
      cache: "no-store",
    });
    const payload = await schedulerResponse.json();
    if (!schedulerResponse.ok) throw new Error(`Scheduler HTTP ${schedulerResponse.status}`);
    const candidates = (Array.isArray(payload.weeklySchedules) ? payload.weeklySchedules : [])
      .filter((row) => row?.enabled === true && row?.automationMode === "automatic" && row?.scheduleKind === "fixed_weekly")
      .map((row) => nextOccurrence(row))
      .filter(Boolean)
      .sort((left, right) => Date.parse(left.startsAt) - Date.parse(right.startsAt));
    const active = payload.activeGroup;
    const validGroup = active
      && active.status !== "full"
      && active.status !== "disabled"
      && /^\d+\.\s*CLB Toán Sơ Đồ\s*-\s*Thầy Vinh$/iu.test(String(active.name || "").trim())
      && /^https:\/\/zalo\.me\/g\/[a-zA-Z0-9_-]+/.test(String(active.url || ""));
    const group = validGroup ? {
      id: String(active.id || "group"),
      name: String(active.name || "Nhóm Zalo phụ huynh").slice(0, 120),
      url: String(active.url),
    } : null;
    const workshop = candidates[0] || null;
    response.status(200).json({
      ok: true,
      source: "zalo_scheduler",
      fallback: false,
      synchronized: Boolean(workshop && group),
      workshop,
      group,
      upcoming: candidates.slice(0, 6),
    });
  } catch (error) {
    console.error("Unable to load Zalo Scheduler public workshop context", error);
    response.status(502).json({ ok: false, error: "Không tải được lịch Scheduler" });
  }
};
