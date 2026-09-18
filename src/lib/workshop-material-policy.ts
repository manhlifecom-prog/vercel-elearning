import { randomBytes } from "node:crypto";

const BASE58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
export const WORKSHOP_MATERIAL_DURATION_MS = 168 * 60 * 60 * 1000;
export const WORKSHOP_MATERIAL_PREVIEW_MS = 30 * 60 * 1000;

export function makeWorkshopMaterialShortId(bytes = randomBytes(12)) {
  let result = "";
  for (let index = 0; result.length < 12; index += 1) {
    const value = bytes[index % bytes.length];
    if (value >= 232) continue;
    result += BASE58[value % BASE58.length];
  }
  return result;
}

export function computeWorkshopMaterialExpiry(activatedAt: string, preview = false) {
  const start = Date.parse(activatedAt);
  if (!Number.isFinite(start)) throw new Error("Thời điểm kích hoạt không hợp lệ.");
  return new Date(start + (preview ? WORKSHOP_MATERIAL_PREVIEW_MS : WORKSHOP_MATERIAL_DURATION_MS)).toISOString();
}
