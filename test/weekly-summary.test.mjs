import test from "node:test";
import assert from "node:assert/strict";
import { getWeekMondayIso, addDaysIso, formatIsoLocal, formatDayMonth, loadTracker, saveTracker, toggleTrackerWeek, addTrackerGuard, removeTrackerGuard, parseTrackerImport, mergeTrackerImport, weekLabelToSortKey, sortTrackerForDisplay, latestWeekLabel } from "../features/weekly-summary.js";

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

test("parseTrackerImport parses multi-line entries by name: markers", () => {
  const entries = parseTrackerImport("ישי: 26.10, 30.11\nמאור:\nליאני: 26.10,23.11, 14.12 ,21.12\nריק: לא תאריך");
  assert.deepEqual(entries, [
    { name: "ישי", weeks: ["26.10", "30.11"] },
    { name: "מאור", weeks: [] },
    { name: "ליאני", weeks: ["26.10", "23.11", "14.12", "21.12"] },
    { name: "ריק", weeks: [] },
  ]);
});

test("parseTrackerImport survives a paste flattened into one line", () => {
  const flat = "לישע: 7.12 חברוני: 28.9 שגיא: 19.10 מאור: עידן: 28.9, 12.10 ליאני: 26.10, 23.11, 14.12, 21.12";
  const entries = parseTrackerImport(flat);
  assert.deepEqual(entries, [
    { name: "לישע", weeks: ["7.12"] },
    { name: "חברוני", weeks: ["28.9"] },
    { name: "שגיא", weeks: ["19.10"] },
    { name: "מאור", weeks: [] },
    { name: "עידן", weeks: ["28.9", "12.10"] },
    { name: "ליאני", weeks: ["26.10", "23.11", "14.12", "21.12"] },
  ]);
});

test("parseTrackerImport ignores words without a colon", () => {
  assert.deepEqual(parseTrackerImport("מאור בלי נקודתיים"), []);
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

test("weekLabelToSortKey treats Sep-Dec as late year and Jan as the next one", () => {
  const now = new Date(2026, 11, 18); // 18.12.2026
  assert.ok(weekLabelToSortKey("21.12", now) > weekLabelToSortKey("14.12", now));
  assert.ok(weekLabelToSortKey("4.1", now) > weekLabelToSortKey("28.12", now));
  assert.ok(weekLabelToSortKey("28.9", now) < weekLabelToSortKey("5.10", now));
  assert.equal(weekLabelToSortKey("לא תאריך", now), null);
});

test("sortTrackerForDisplay: fewest completions first, then oldest last week", () => {
  const now = new Date(2026, 11, 18);
  const t = [
    { name: "ליאני", weeks: ["26.10", "23.11", "14.12", "21.12"] },
    { name: "ישי", weeks: ["26.10"] },
    { name: "מאור", weeks: [] },
    { name: "שלומי", weeks: ["21.12"] },
    { name: "חברוני", weeks: ["28.9"] },
  ];
  const sorted = sortTrackerForDisplay(t, now).map((e) => e.name);
  assert.deepEqual(sorted, ["מאור", "חברוני", "ישי", "שלומי", "ליאני"]);
});

test("latestWeekLabel returns the most recent week label", () => {
  const now = new Date(2026, 11, 18);
  assert.equal(latestWeekLabel(["26.10", "23.11", "14.12", "21.12"], now), "21.12");
  assert.equal(latestWeekLabel(["5.10", "14.12"], now), "14.12");
  assert.equal(latestWeekLabel(["28.12", "4.1"], now), "4.1");
  assert.equal(latestWeekLabel([], now), null);
});
