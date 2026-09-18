import assert from "node:assert/strict";
import test from "node:test";
import { computeWorkshopMaterialExpiry, makeWorkshopMaterialShortId, WORKSHOP_MATERIAL_DURATION_MS, WORKSHOP_MATERIAL_PREVIEW_MS } from "./workshop-material-policy";

test("workshop material IDs are opaque Base58 values with exactly 12 characters", () => {
  const id = makeWorkshopMaterialShortId(Buffer.from(Array.from({ length: 12 }, (_, index) => index + 1)));
  assert.match(id, /^[1-9A-HJ-NP-Za-km-z]{12}$/);
  assert.equal(id.length, 12);
});

test("production access expires after exactly 168 hours and preview after 30 minutes", () => {
  const start = "2026-08-24T01:00:00.000Z";
  assert.equal(Date.parse(computeWorkshopMaterialExpiry(start)) - Date.parse(start), WORKSHOP_MATERIAL_DURATION_MS);
  assert.equal(Date.parse(computeWorkshopMaterialExpiry(start, true)) - Date.parse(start), WORKSHOP_MATERIAL_PREVIEW_MS);
});
