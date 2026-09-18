export const MATERIAL_CYCLE_MS = 7 * 24 * 60 * 60 * 1000;
export const MATERIAL_CYCLE_ANCHOR_MS = Date.parse("2026-08-24T00:00:00+07:00");

export function getRepeatingMaterialCountdown(nowMs: number) {
  const cycleIndex = Math.max(0, Math.floor((nowMs - MATERIAL_CYCLE_ANCHOR_MS) / MATERIAL_CYCLE_MS) + 1);
  const endsAtMs = MATERIAL_CYCLE_ANCHOR_MS + cycleIndex * MATERIAL_CYCLE_MS;
  const total = Math.max(0, Math.floor((endsAtMs - nowMs) / 1000));
  return {
    total,
    days: Math.floor(total / 86400),
    hours: Math.floor((total % 86400) / 3600),
    minutes: Math.floor((total % 3600) / 60),
    seconds: total % 60,
    endsAt: new Date(endsAtMs).toISOString(),
  };
}
