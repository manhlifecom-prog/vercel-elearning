const WEEKDAY_LABELS = ["Chủ nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"];
const CANONICAL_GROUP_NAME = /^\d+\.\s*CLB Toán Sơ Đồ\s*-\s*Thầy Vinh$/iu;

function isRecord(value) {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function canonicalGroup(value) {
  if (!isRecord(value) || value.status === "full" || value.status === "disabled") return null;
  const name = String(value.name || "").replace(/[\r\n<>]/g, " ").replace(/\s+/g, " ").trim();
  if (!CANONICAL_GROUP_NAME.test(name)) return null;
  let url;
  try {
    url = new URL(String(value.url || ""));
  } catch {
    return null;
  }
  if (
    url.protocol !== "https:"
    || url.hostname !== "zalo.me"
    || url.username
    || url.password
    || !/^\/g\/[a-zA-Z0-9_-]+\/?$/.test(url.pathname)
  ) return null;
  return {
    id: String(value.id || "group").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 100) || "group",
    name: name.slice(0, 120),
    url: `https://zalo.me${url.pathname.replace(/\/$/, "")}`,
  };
}

function canonicalWorkshop(value) {
  if (!isRecord(value)) return null;
  const startsAt = String(value.startsAt || "").trim();
  const match = startsAt.match(/^(\d{4})-(\d{2})-(\d{2})T([01]\d|2[0-3]):([0-5]\d):(?:[0-5]\d)(?:\.\d{1,3})?\+07:00$/);
  const startTime = String(value.startTime || "").trim();
  const dateLabel = String(value.dateLabel || "").trim();
  const weekday = Number(value.weekday);
  const parsedParts = match && Number.isFinite(Date.parse(startsAt)) ? vietnamParts(new Date(startsAt)) : null;
  const parsedWeekday = parsedParts ? { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }[parsedParts.weekday] : null;
  if (
    !match
    || !Number.isFinite(Date.parse(startsAt))
    || !parsedParts
    || `${parsedParts.year}-${parsedParts.month}-${parsedParts.day}` !== `${match[1]}-${match[2]}-${match[3]}`
    || startTime !== `${match[4]}:${match[5]}`
    || dateLabel !== `${match[3]}/${match[2]}/${match[1]}`
    || !Number.isInteger(weekday)
    || weekday < 0
    || weekday > 6
    || weekday !== parsedWeekday
    || String(value.weekdayLabel || "").trim() !== WEEKDAY_LABELS[weekday]
  ) return null;
  return {
    dateLabel,
    name: String(value.name || "Hội thảo Toán Sơ Đồ").replace(/[\r\n<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, 80) || "Hội thảo Toán Sơ Đồ",
    scheduleId: String(value.scheduleId || "workshop").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 80) || "workshop",
    startTime,
    startsAt,
    weekday,
    weekdayLabel: WEEKDAY_LABELS[weekday],
  };
}

function sameGroup(left, right) {
  if (!left || !right) return false;
  return (left.id !== "group" && right.id !== "group" && left.id === right.id) || left.url === right.url;
}

function weeklyScheduleOwnsGroup(schedule, group) {
  if (!isRecord(schedule) || !group) return false;
  if (
    schedule.groupSelectionMode === "fixed"
    && String(schedule.fixedGroupId || "").trim()
    && String(schedule.fixedGroupId || "").trim() === group.id
  ) return true;
  return Array.isArray(schedule.assignedGroups) && schedule.assignedGroups.some((rawGroup) => {
    const assigned = canonicalGroup(rawGroup);
    return sameGroup(assigned, group);
  });
}

function scheduledGroup(schedule) {
  if (!isRecord(schedule) || !Array.isArray(schedule.assignedGroups)) return null;
  for (const value of schedule.assignedGroups) {
    const group = canonicalGroup(value);
    if (group) return group;
  }
  return null;
}

function canonicalCurrentSelection(payload) {
  const current = isRecord(payload?.currentWorkshop) ? payload.currentWorkshop : null;
  if (!current || current.fallback === true || current.synchronized !== true) return null;
  const workshop = canonicalWorkshop(current.workshop);
  const group = canonicalGroup(current.group);
  return workshop && group ? { workshop, group, selection: "current_workshop" } : null;
}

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
      .map((row) => ({ raw: row, workshop: nextOccurrence(row) }))
      .filter((candidate) => candidate.workshop)
      .sort((left, right) => Date.parse(left.workshop.startsAt) - Date.parse(right.workshop.startsAt));
    let selected = canonicalCurrentSelection(payload);
    if (!selected) {
      const activeGroup = canonicalGroup(payload.activeGroup);
      const automatic = activeGroup
        ? candidates.find((candidate) => weeklyScheduleOwnsGroup(candidate.raw, activeGroup)) || candidates[0]
        : null;
      if (automatic) {
        selected = { workshop: automatic.workshop, group: activeGroup, selection: "automatic_weekly" };
      } else {
        const scheduled = candidates
          .map((candidate) => ({ ...candidate, group: scheduledGroup(candidate.raw) }))
          .find((candidate) => candidate.group);
        if (scheduled) selected = { workshop: scheduled.workshop, group: scheduled.group, selection: "scheduled_group" };
      }
    }
    const upcoming = [];
    for (const workshop of [selected?.workshop, ...candidates.map((candidate) => candidate.workshop)]) {
      if (!workshop || upcoming.some((entry) => entry.scheduleId === workshop.scheduleId && entry.startsAt === workshop.startsAt)) continue;
      upcoming.push(workshop);
    }
    response.status(200).json({
      ok: true,
      source: "zalo_scheduler",
      fallback: false,
      synchronized: Boolean(selected),
      selection: selected?.selection || null,
      workshop: selected?.workshop || null,
      group: selected?.group || null,
      upcoming: upcoming.slice(0, 6),
    });
  } catch (error) {
    console.error("Unable to load Zalo Scheduler public workshop context", error);
    response.status(502).json({ ok: false, error: "Không tải được lịch Scheduler" });
  }
};
