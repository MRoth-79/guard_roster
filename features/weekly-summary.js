/**
 * Weekly summary — aggregate totals of the loaded week,
 * plus the "completed 5 shifts" tracker.
 * The tracker ships empty: no personal data in the public code.
 * The user fills it himself (import paste or add-guard); data lives
 * only in his browser's localStorage.
 */

export function summarizeShiftCounts(counts, target) {
  const values = Object.values(counts || {}).map((n) => Number(n) || 0);
  return {
    totalShifts: values.reduce((sum, n) => sum + n, 0),
    reachedTarget: values.filter((n) => n >= target).length,
  };
}

export function getWeekMondayIso(isoDate) {
  const d = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(d.getTime())) return "";
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return toIsoLocal(d);
}

export function addDaysIso(isoDate, days) {
  const d = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(d.getTime())) return "";
  d.setDate(d.getDate() + days);
  return toIsoLocal(d);
}

export function formatIsoLocal(isoDate) {
  const [y, m, d] = String(isoDate || "").split("-");
  if (!y || !m || !d) return "";
  return `${d}.${m}.${y}`;
}

export function formatDayMonth(isoDate) {
  const [y, m, d] = String(isoDate || "").split("-");
  if (!y || !m || !d) return "";
  return `${Number(d)}.${Number(m)}`;
}

function toIsoLocal(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function todayIsoLocal() {
  return toIsoLocal(new Date());
}

const TRACKER_STORAGE_KEY = "weekly5Tracker";

export function loadTracker(storage) {
  const store = storage || (typeof localStorage !== "undefined" ? localStorage : null);
  if (!store) return [];
  try {
    const raw = store.getItem(TRACKER_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.every((e) => e && typeof e.name === "string" && Array.isArray(e.weeks))) {
      return parsed;
    }
  } catch {}
  return [];
}

export function saveTracker(tracker, storage) {
  const store = storage || (typeof localStorage !== "undefined" ? localStorage : null);
  if (!store) return;
  try { store.setItem(TRACKER_STORAGE_KEY, JSON.stringify(tracker)); } catch {}
}

export function toggleTrackerWeek(tracker, name, weekLabel) {
  const entry = (tracker || []).find((e) => e.name === name);
  if (!entry || !weekLabel) return tracker;
  const idx = entry.weeks.indexOf(weekLabel);
  if (idx >= 0) entry.weeks.splice(idx, 1);
  else entry.weeks.push(weekLabel);
  return tracker;
}

export function addTrackerGuard(tracker, name) {
  const clean = String(name || "").trim();
  if (!clean) return tracker;
  if (!tracker.some((e) => e.name === clean)) tracker.push({ name: clean, weeks: [] });
  return tracker;
}

export function removeTrackerGuard(tracker, name) {
  const idx = (tracker || []).findIndex((e) => e.name === name);
  if (idx >= 0) tracker.splice(idx, 1);
  return tracker;
}

/**
 * Parse an import paste: one line per guard, "name: week, week, ...".
 * Weeks are day.month labels as in the sheet (e.g. 21.12).
 */
export function parseTrackerImport(text) {
  const entries = [];
  String(text || "").split(/\r?\n/).forEach((line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    const sep = trimmed.indexOf(":");
    if (sep < 0) {
      if (trimmed) entries.push({ name: trimmed, weeks: [] });
      return;
    }
    const name = trimmed.slice(0, sep).trim();
    if (!name) return;
    const weeks = trimmed.slice(sep + 1).split(",").map((w) => w.trim()).filter((w) => /^\d{1,2}\.\d{1,2}$/.test(w));
    entries.push({ name, weeks });
  });
  return entries;
}

export function mergeTrackerImport(tracker, text) {
  parseTrackerImport(text).forEach((incoming) => {
    const existing = tracker.find((e) => e.name === incoming.name);
    if (!existing) {
      tracker.push({ name: incoming.name, weeks: [...incoming.weeks] });
    } else {
      incoming.weeks.forEach((w) => { if (!existing.weeks.includes(w)) existing.weeks.push(w); });
    }
  });
  return tracker;
}

export function renderTrackerTable(tracker, currentWeekLabel) {
  let html = `<table class="summary-table tracker-table"><thead><tr><th>מס'</th><th>שומר</th><th>השלים 5</th><th>בשבועות של</th><th></th></tr></thead><tbody>`;
  if (!tracker.length) {
    html += `<tr><td colspan="5">אין שומרים עדיין. הוסף שומר או ייבא מהגיליון.</td></tr>`;
  }
  tracker.forEach((entry, i) => {
    const count = entry.weeks.length;
    const rowClass = count >= 2 ? "shifts-5-count" : (count === 0 ? "low-shifts" : "");
    const weeks = entry.weeks.length
      ? entry.weeks.map((w) => w === currentWeekLabel ? `<strong>${this.escapeHtml(w)}</strong>` : this.escapeHtml(w)).join(", ")
      : "—";
    html += `<tr class="${rowClass}" data-guard="${this.escapeHtml(entry.name)}"><td>${i + 1}</td><td>${this.escapeHtml(entry.name)}</td><td>${count}</td><td style="font-size:.82rem">${weeks}</td><td><button type="button" class="tracker-remove" data-guard="${this.escapeHtml(entry.name)}" aria-label="הסר ${this.escapeHtml(entry.name)}">✕</button></td></tr>`;
  });
  html += `</tbody></table>`;
  return html;
}

export function renderWeeklySummary() {
  const content = this.el.weeklySummaryContent;
  if (!content) return;
  const parsed = this.Store.getState().parsedData;
  const hasSchedule = !!(parsed && Array.isArray(parsed.data) && this.matrixHasAssignments(parsed.data));
  const mondayIso = getWeekMondayIso(this.el.startDate.value);
  const currentWeekLabel = formatDayMonth(mondayIso);

  let html = "";
  if (hasSchedule) {
    const insights = this.calculateScheduleInsights(parsed.data, parsed.days);
    const { totalShifts, reachedTarget } = summarizeShiftCounts(insights.allShifts, this.C.RULES.MAX_ALLOWED);
    const weekEndIso = addDaysIso(mondayIso, 6);
    const completed = !!(weekEndIso && todayIsoLocal() > weekEndIso);
    html += `
    <div class="summary-bar">
      <div class="summary-card"><span class="label">שבוע של יום שני</span><span class="value">${formatIsoLocal(mondayIso)}</span></div>
      <div class="summary-card"><span class="label">סך המשמרות</span><span class="value">${totalShifts}</span></div>
      <div class="summary-card"><span class="label">הגיעו ל־${this.C.RULES.MAX_ALLOWED} משמרות</span><span class="value">${reachedTarget}</span></div>
    </div>
    <p class="subtle">${completed ? "השבוע הסתיים." : "השבוע עוד לא הסתיים — המספרים לפי הסידור שטעון עכשיו."}</p>`;
  } else {
    html += `<p class="subtle">אין סידור טעון כרגע, אז אין סיכום שבועי. מעקב ההשלמות מופיע למטה.</p>`;
  }

  const tracker = loadTracker();
  html += `<h3 class="tracker-title">מעקב השלמת 5 משמרות</h3>`;
  html += this.renderTrackerTable(tracker, currentWeekLabel);
  html += `<p class="subtle">הקש על שומר כדי לסמן או להסיר אצלו את השבוע הטעון (${this.escapeHtml(currentWeekLabel || "—")}). הנתונים נשמרים רק בדפדפן שלך.</p>`;
  html += `
  <div class="tracker-actions">
    <button type="button" id="trackerAddGuard" class="btn btn-neutral">➕ הוסף שומר</button>
  </div>
  <label class="subtle" for="trackerImportBox">ייבוא מהגיליון, שורה לכל שומר: שם: שבוע, שבוע</label>
  <textarea id="trackerImportBox" rows="3" placeholder="למשל: ישי: 26.10, 30.11"></textarea>
  <button type="button" id="trackerImportApply" class="btn btn-neutral">ייבא</button>`;
  content.innerHTML = html;
}

export function toggleTrackerFor(name) {
  const label = formatDayMonth(getWeekMondayIso(this.el.startDate.value));
  if (!label) return;
  const tracker = loadTracker();
  toggleTrackerWeek(tracker, name, label);
  saveTracker(tracker);
  this.renderWeeklySummary();
}

export function addTrackerGuardPrompt() {
  const name = (typeof window !== "undefined" && window.prompt) ? window.prompt("שם השומר:") : null;
  if (!name || !name.trim()) return;
  const tracker = loadTracker();
  addTrackerGuard(tracker, name);
  saveTracker(tracker);
  this.renderWeeklySummary();
}

export function removeTrackerGuardByName(name) {
  const tracker = loadTracker();
  removeTrackerGuard(tracker, name);
  saveTracker(tracker);
  this.renderWeeklySummary();
}

export function applyTrackerImport() {
  const box = this.el.weeklySummaryContent?.querySelector("#trackerImportBox");
  const text = box ? box.value : "";
  if (!text || !text.trim()) return;
  const tracker = loadTracker();
  mergeTrackerImport(tracker, text);
  saveTracker(tracker);
  this.renderWeeklySummary();
}

export function toggleWeeklySummaryPanel() {
  const panel = this.el.weeklySummaryPanel;
  if (!panel) return;
  const willOpen = panel.style.display !== "block";
  if (willOpen) this.renderWeeklySummary();
  panel.style.display = willOpen ? "block" : "none";
  this.el.weeklySummaryButton?.setAttribute("aria-expanded", String(willOpen));
}

export function closeWeeklySummaryPanel() {
  if (this.el.weeklySummaryPanel) this.el.weeklySummaryPanel.style.display = "none";
  this.el.weeklySummaryButton?.setAttribute("aria-expanded", "false");
}
