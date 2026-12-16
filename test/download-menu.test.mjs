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
}

function buildDom(document) {
  const body = document.body;
  const wrap = document.createElement("div");
  wrap.className = "download-menu-wrap";
  wrap.innerHTML = `
    <button type="button" id="downloadMenuButton" aria-haspopup="menu" aria-expanded="false" aria-controls="downloadMenu">הורדת סידור</button>
    <div id="downloadMenu" role="menu" hidden>
      <button type="button" id="downloadImageButton" role="menuitem">תמונה ל־WhatsApp</button>
      <button type="button" id="downloadHtmlButton" role="menuitem">קובץ HTML</button>
    </div>`;
  body.appendChild(wrap);
  for (const id of REQUIRED_IDS) {
    if (document.getElementById(id)) continue;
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
}

test("download menu opens with click, closes on Escape and outside click", async () => {
  const window = new Window({ url: "http://localhost/" });
  installBrowserGlobals(window);
  buildDom(window.document);
  await import("../main.js");

  const doc = window.document;
  const btn = doc.getElementById("downloadMenuButton");
  const menu = doc.getElementById("downloadMenu");
  const imageItem = doc.getElementById("downloadImageButton");
  const htmlItem = doc.getElementById("downloadHtmlButton");

  assert.equal(btn.getAttribute("aria-expanded"), "false");
  assert.equal(menu.hidden, true);

  btn.click();
  assert.equal(menu.hidden, false, "menu opens on click");
  assert.equal(btn.getAttribute("aria-expanded"), "true");
  assert.equal(doc.activeElement, imageItem, "first item focused on open");

  menu.dispatchEvent(new window.KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
  assert.equal(doc.activeElement, htmlItem, "ArrowDown moves to next item");
  menu.dispatchEvent(new window.KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true }));
  assert.equal(doc.activeElement, imageItem, "ArrowUp moves back");

  menu.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  assert.equal(menu.hidden, true, "Escape closes menu");
  assert.equal(btn.getAttribute("aria-expanded"), "false");
  assert.equal(doc.activeElement, btn, "focus returns to menu button");

  btn.dispatchEvent(new window.KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
  assert.equal(menu.hidden, false, "ArrowDown on button opens menu");
  assert.equal(doc.activeElement, imageItem);

  doc.body.dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
  assert.equal(menu.hidden, true, "outside click closes menu");

  btn.click();
  assert.equal(menu.hidden, false, "menu reopens");
  imageItem.click();
  assert.equal(menu.hidden, true, "choosing an item closes the menu");
});
