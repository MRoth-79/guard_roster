import test from "node:test";
import assert from "node:assert/strict";
import { Window } from "happy-dom";

const REQUIRED_IDS = [
  "startDate", "startDateLabel", "googleSheetUrl", "fetchStatus", "guardButtonsContainer",
  "quickFetchButton", "autoScheduleButton", "saveToCloudButton", "loadFromCloudButton",
  "downloadHtmlButton", "downloadMenuButton", "downloadMenu", "downloadImageButton", "openSheetButton", "btnExcelUpdate", "btnExcelClear",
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
  g.KeyboardEvent = window.KeyboardEvent;
  g.getComputedStyle = window.getComputedStyle.bind(window);
  g.requestAnimationFrame = (cb) => setTimeout(cb, 0);
  g.cancelAnimationFrame = clearTimeout;
  g.alert = () => {};
  window.alert = g.alert;
  g.prompt = () => null;
  window.prompt = g.prompt;
}

function buildDom(document) {
  const body = document.body;
  for (const id of REQUIRED_IDS) {
    let el;
    if (id === "excel-grid") el = document.createElement("table");
    else if (id === "weekStartSelect" || id === "autoMode") el = document.createElement("select");
    else if (id === "startDate" || id === "shiftReqScopeWeek") el = document.createElement("input");
    else el = document.createElement("div");
    el.id = id;
    if (id === "startDate") el.type = "date";
    if (id === "shiftReqScopeWeek") el.type = "checkbox";
    body.appendChild(el);
  }
  const panel = document.createElement("div");
  panel.id = "weeklySummaryPanel";
  panel.className = "card collapsible";
  panel.innerHTML = `<button type="button" id="weeklySummaryClose">סגור</button><div id="weeklySummaryContent"></div>`;
  body.appendChild(panel);
  const btn = document.createElement("button");
  btn.type = "button";
  btn.id = "weeklySummaryButton";
  btn.setAttribute("aria-expanded", "false");
  body.appendChild(btn);
}

test("weekly summary panel: aggregates for the loaded week and the 5-shift tracker", async () => {
  const window = new Window({ url: "http://localhost/" });
  installBrowserGlobals(window);
  buildDom(window.document);
  await import("../main.js");
  const app = window.ShiftSchedulerApp;
  const doc = window.document;

  doc.getElementById("startDate").value = "2026-12-14"; // Monday

  // Empty state first: no schedule loaded.
  app.toggleWeeklySummaryPanel();
  const panel = doc.getElementById("weeklySummaryPanel");
  const content = doc.getElementById("weeklySummaryContent");
  assert.equal(panel.style.display, "block");
  assert.match(content.textContent, /אין סידור טעון/);
  assert.equal(doc.getElementById("weeklySummaryButton").getAttribute("aria-expanded"), "true");

  // Load a schedule: two guards, 5 + 3 shifts = 8 total, one reached 5.
  const slots = app.C.TIME_SLOTS.length;
  const data = Array.from({ length: slots }, () => Array(7).fill(""));
  const flat = [];
  for (let i = 0; i < 5; i++) flat.push("אבי");
  for (let i = 0; i < 3; i++) flat.push("דני");
  let k = 0;
  for (let r = 0; r < slots && k < flat.length; r++) {
    for (let c = 0; c < 7 && k < flat.length; c++) data[r][c] = flat[k++];
  }
  app.Store.setState({ parsedData: { days: app.state.expectedDays, data }, startDate: "2026-12-14" });

  app.toggleWeeklySummaryPanel(); // close
  assert.equal(panel.style.display, "none");
  app.toggleWeeklySummaryPanel(); // reopen with data
  assert.equal(panel.style.display, "block");
  assert.match(content.innerHTML, /14\.12\.2026/);
  assert.match(content.innerHTML, /<span class="value">8<\/span>/);
  assert.match(content.innerHTML, /<span class="value">1<\/span>/);
  assert.doesNotMatch(content.innerHTML, /אבי|דני/, "no names in the aggregate view");

  // --- tracker: starts empty, import fills it, row click toggles the loaded week ---
  app.renderWeeklySummary();
  assert.match(content.textContent, /אין שומרים עדיין/, "tracker starts empty");

  const box = content.querySelector("#trackerImportBox");
  box.value = "ישי: 26.10\nמאור";
  content.querySelector("#trackerImportApply").dispatchEvent(new window.MouseEvent("click", { bubbles: true }));

  let rows = content.querySelectorAll("tr[data-guard]");
  assert.equal(rows.length, 2, "import added two guards");
  assert.match(content.querySelector('tr[data-guard="ישי"]').textContent, /26\.10/);

  const maor = content.querySelector('tr[data-guard="מאור"]');
  maor.dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
  assert.match(content.querySelector('tr[data-guard="מאור"]').textContent, /14\.12/, "click marks the loaded week");

  content.querySelector('.tracker-remove[data-guard="מאור"]').dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
  rows = content.querySelectorAll("tr[data-guard]");
  assert.equal(rows.length, 1, "remove button deletes the guard");
});
