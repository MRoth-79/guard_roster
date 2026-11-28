import test from "node:test";
import assert from "node:assert/strict";
import { bootApp, buildAvailability, runAutoSchedule } from "./lib/boot-app.mjs";

const LEGACY_KEY = "vacations__global";

function countName(matrix, name) {
  return matrix.flat().join(",").split(",").map((s) => s.trim()).filter((n) => n === name).length;
}

/** Boots a clean app once to learn the current week, a guard, and a valid saved FULL_STATE. */
async function prepareStaleSeed() {
  const probe = await bootApp();
  const { guards, matrix } = buildAvailability(probe.app);
  const iso = probe.app.getIsoDatesForWeek(probe.app.el.startDate.value);
  const staleMap = { [guards[0]]: { from: iso[0], to: iso[iso.length - 1] } };
  const fullStateKey = probe.app.C.STORAGE_KEYS.FULL_STATE;
  const fullState = { ...probe.app.makeSnapshot(), vacations: staleMap };
  const seed = (ls) => {
    ls.setItem(LEGACY_KEY, JSON.stringify(staleMap));
    ls.setItem("leaveScopeWeek", "1");
    ls.setItem(fullStateKey, JSON.stringify(fullState));
  };
  return { guards, matrix, seed, staleMap, fullStateKey };
}

test("init purges stale vacations from localStorage and FULL_STATE", async () => {
  const { seed, fullStateKey } = await prepareStaleSeed();
  const { window } = await bootApp({ seed });
  const ls = window.localStorage;
  assert.equal(ls.getItem(LEGACY_KEY), null);
  assert.equal(ls.getItem("leaveScopeWeek"), null);
  const raw = ls.getItem(fullStateKey);
  if (raw) assert.equal("vacations" in JSON.parse(raw), false);
});

test("purgeLegacyVacations is idempotent and never throws", async () => {
  const { seed } = await prepareStaleSeed();
  const { app, window } = await bootApp({ seed });
  app.purgeLegacyVacations();
  app.purgeLegacyVacations();
  window.localStorage.setItem(app.C.STORAGE_KEYS.FULL_STATE, "{not json");
  assert.doesNotThrow(() => app.purgeLegacyVacations());
});

test("stale vacation data never excludes a guard from auto-scheduling", async () => {
  const { guards, matrix, seed } = await prepareStaleSeed();

  const clean = await bootApp();
  const expected = runAutoSchedule(clean.app, matrix);

  const stale = await bootApp({ seed });
  const actual = runAutoSchedule(stale.app, matrix);

  assert.ok(countName(actual, guards[0]) >= 1, "guard with stale leave must get at least one shift");
  assert.deepEqual(actual, expected, "result must equal the run without stale data");
});

test("applyCloudSnapshot ignores a legacy vacations field", async () => {
  const { app, window } = await bootApp();
  const snapshot = { ...app.makeCloudSnapshot(), vacations: { "שגיא": { from: "2020-01-01", to: "2099-12-31" } } };
  assert.doesNotThrow(() => app.applyCloudSnapshot(snapshot));
  assert.equal(window.localStorage.getItem(LEGACY_KEY), null);
  const raw = window.localStorage.getItem(app.C.STORAGE_KEYS.FULL_STATE);
  if (raw) assert.equal("vacations" in JSON.parse(raw), false);
});

test("makeCloudSnapshot and makeSnapshot have no vacations key", async () => {
  const { app } = await bootApp();
  assert.equal("vacations" in app.makeCloudSnapshot(), false);
  assert.equal("vacations" in app.makeSnapshot(), false);
});
