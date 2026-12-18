import test from "node:test";
import assert from "node:assert/strict";
import { summarizeShiftCounts, getWeekMondayIso, addDaysIso, formatIsoLocal } from "../features/weekly-summary.js";

test("summarizeShiftCounts sums totals and counts who reached the target", () => {
  const r = summarizeShiftCounts({ a: 5, b: 3, c: 5, d: 0 }, 5);
  assert.equal(r.totalShifts, 13);
  assert.equal(r.reachedTarget, 2);
});

test("summarizeShiftCounts counts above-target as reached", () => {
  const r = summarizeShiftCounts({ a: 6, b: 4 }, 5);
  assert.equal(r.totalShifts, 10);
  assert.equal(r.reachedTarget, 1);
});

test("summarizeShiftCounts handles empty and missing input", () => {
  assert.deepEqual(summarizeShiftCounts({}, 5), { totalShifts: 0, reachedTarget: 0 });
  assert.deepEqual(summarizeShiftCounts(null, 5), { totalShifts: 0, reachedTarget: 0 });
});

test("getWeekMondayIso returns the Monday of the containing week", () => {
  assert.equal(getWeekMondayIso("2026-12-14"), "2026-12-14"); // Monday itself
  assert.equal(getWeekMondayIso("2026-12-18"), "2026-12-14"); // Friday
  assert.equal(getWeekMondayIso("2026-12-20"), "2026-12-14"); // Sunday
});

test("getWeekMondayIso rejects invalid input", () => {
  assert.equal(getWeekMondayIso("not-a-date"), "");
  assert.equal(getWeekMondayIso(""), "");
});

test("addDaysIso and formatIsoLocal", () => {
  assert.equal(addDaysIso("2026-12-14", 6), "2026-12-20");
  assert.equal(formatIsoLocal("2026-12-14"), "14.12.2026");
  assert.equal(formatIsoLocal(""), "");
});
