import assert from "node:assert/strict";
import test from "node:test";
import { getRepeatingMaterialCountdown, MATERIAL_CYCLE_ANCHOR_MS, MATERIAL_CYCLE_MS } from "./repeating-material-cycle";

test("the permanent material countdown restarts every seven days", () => {
  const oneSecondBefore = getRepeatingMaterialCountdown(MATERIAL_CYCLE_ANCHOR_MS + MATERIAL_CYCLE_MS - 1000);
  assert.equal(oneSecondBefore.total, 1);

  const reset = getRepeatingMaterialCountdown(MATERIAL_CYCLE_ANCHOR_MS + MATERIAL_CYCLE_MS);
  assert.equal(reset.total, MATERIAL_CYCLE_MS / 1000);
  assert.deepEqual([reset.days, reset.hours, reset.minutes, reset.seconds], [7, 0, 0, 0]);

  const thirdCycle = getRepeatingMaterialCountdown(MATERIAL_CYCLE_ANCHOR_MS + (2 * MATERIAL_CYCLE_MS) + 1234);
  assert.equal(thirdCycle.total, (MATERIAL_CYCLE_MS / 1000) - 2);
});
