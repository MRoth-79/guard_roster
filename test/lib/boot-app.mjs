import { Window } from "happy-dom";

const REQUIRED_IDS = [
  "startDate", "startDateLabel", "googleSheetUrl", "fetchStatus", "guardButtonsContainer",
  "quickFetchButton", "autoScheduleButton", "saveToCloudButton", "loadFromCloudButton",
  "downloadHtmlButton", "openSheetButton", "btnExcelUpdate", "btnExcelClear",
  "openShiftReqBtn", "shiftReqPanel", "shiftReqClose", "shiftReqScopeWeek",
  "weekStartSelect", "shiftReqGrid", "statusBanner", "resultsContainer",
  "excel-grid", "toggleGuardPickerButton", "guardPickerPanel",
  "toggleUrlButton", "urlInputWrap", "autoMode",
];

function installBrowserGlobals(window) {
  const g = globalThis;
  g.window = window;
  g.document = window.document;
  g.localStorage = window.localStorage;
  g.sessionStorage = window.sessionStorage;
  g.HTMLElement = window.HTMLElement;
  g.Node = window.Node;
  g.Element = window.Element;
  g.Event = window.Event;
  g.CustomEvent = window.CustomEvent;
  g.getComputedStyle = window.getComputedStyle.bind(window);
  g.requestAnimationFrame = (cb) => setTimeout(cb, 0);
  g.cancelAnimationFrame = clearTimeout;
}

function buildMinimalDom(document) {
  const body = document.body;
  for (const id of REQUIRED_IDS) {
    if (id === "shiftReqScopeWeek") {
      const input = document.createElement("input");
      input.type = "checkbox";
      input.id = id;
      body.appendChild(input);
      continue;
    }
    if (id === "weekStartSelect" || id === "autoMode") {
      const select = document.createElement("select");
      select.id = id;
      body.appendChild(select);
      continue;
    }
    if (id === "excel-grid") {
      const table = document.createElement("table");
      table.id = id;
      body.appendChild(table);
      continue;
    }
    const el = document.createElement(id === "startDate" ? "input" : "div");
    el.id = id;
    if (id === "startDate") el.type = "date";
    body.appendChild(el);
  }
}

let bootCounter = 0;

/**
 * Boots a fresh app instance in a fresh happy-dom window.
 * `seed(localStorage)` runs before main.js is evaluated (i.e. before init()).
 */
export async function bootApp({ seed } = {}) {
  const window = new Window({ url: "http://localhost/" });
  installBrowserGlobals(window);
  buildMinimalDom(window.document);
  if (seed) seed(window.localStorage);
  bootCounter += 1;
  await import(`../../main.js?boot=${bootCounter}`);
  return { window, app: window.ShiftSchedulerApp };
}

/** Deterministic availability: every cell lists 5 of the first 8 known guards. */
export function buildAvailability(app) {
  const guards = Object.keys(app.C.COLOR_MAP).slice(0, 8);
  const matrix = app.C.TIME_SLOTS.map((_, s) => app.state.expectedDays.map((_, d) => (
    [0, 1, 2, 3, 4].map((k) => guards[(s * 3 + d + k) % guards.length]).join(", ")
  )));
  return { guards, matrix };
}

export function runAutoSchedule(app, matrix) {
  app.state.availabilityMatrix = matrix.map((row) => [...row]);
  app.state.excelMatrix = matrix.map((row) => [...row]);
  app.autoSchedule({ skipUndo: true });
  return app.state.excelMatrix.map((row) => [...row]);
}
