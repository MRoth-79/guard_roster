import test from "node:test";
import assert from "node:assert/strict";
import { summarizeShiftCounts, getWeekMondayIso, addDaysIso, formatIsoLocal, formatDayMonth, loadTracker, saveTracker, toggleTrackerWeek, addTrackerGuard, removeTrackerGuard, parseTrackerImport, mergeTrackerImport } from "../features/weekly-summary.js";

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

test("formatDayMonth formats like the sheet labels", () => {
  assert.equal(formatDayMonth("2026-12-14"), "14.12");
  assert.equal(formatDayMonth("2026-09-28"), "28.9");
  assert.equal(formatDayMonth(""), "");
});

test("loadTracker starts empty: no personal data ships in the code", () => {
  const store = new Map();
  const storage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, v),
  };
  assert.deepEqual(loadTracker(storage), []);
  const t = [{ name: "ישי", weeks: ["26.10"] }];
  saveTracker(t, storage);
  assert.deepEqual(loadTracker(storage), t);
});

test("parseTrackerImport parses name: weeks lines", () => {
  const entries = parseTrackerImport("ישי: 26.10, 30.11\nמאור\nליאני: 26.10,23.11, 14.12 ,21.12\nריק: לא תאריך");
  assert.deepEqual(entries, [
    { name: "ישי", weeks: ["26.10", "30.11"] },
    { name: "מאור", weeks: [] },
    { name: "ליאני", weeks: ["26.10", "23.11", "14.12", "21.12"] },
    { name: "ריק", weeks: [] },
  ]);
});

test("mergeTrackerImport adds new guards and unions weeks for existing ones", () => {
  const t = [{ name: "ישי", weeks: ["26.10"] }];
  mergeTrackerImport(t, "ישי: 26.10, 30.11\nחדש: 7.12");
  assert.deepEqual(t, [
    { name: "ישי", weeks: ["26.10", "30.11"] },
    { name: "חדש", weeks: ["7.12"] },
  ]);
});

test("addTrackerGuard and removeTrackerGuard", () => {
  const t = [];
  addTrackerGuard(t, "  ישי  ");
  addTrackerGuard(t, "ישי");
  addTrackerGuard(t, "");
  assert.deepEqual(t, [{ name: "ישי", weeks: [] }]);
  removeTrackerGuard(t, "ישי");
  assert.deepEqual(t, []);
});

test("toggleTrackerWeek adds and removes a week label", () => {
  const t = [{ name: "מאור", weeks: [] }];
  toggleTrackerWeek(t, "מאור", "21.12");
  assert.deepEqual(t[0].weeks, ["21.12"]);
  toggleTrackerWeek(t, "מאור", "21.12");
  assert.deepEqual(t[0].weeks, []);
  toggleTrackerWeek(t, "לא קיים", "21.12");
  assert.deepEqual(t[0].weeks, []);
});
