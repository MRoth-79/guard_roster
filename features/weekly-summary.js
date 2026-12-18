/**
 * Weekly summary — aggregate totals of the loaded week,
 * plus the "completed 5 shifts" tracker.
 * The tracker ships empty: no personal data in the public code.
 * The user fills it himself (import paste or add-guard); data lives
 * only in his browser's localStorage.
 */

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
/**
 * Parse an import paste. Entries are detected by a "name:" marker, so the
 * paste works both multi-line and flattened into one line (mobile paste).
 * Weeks are day.month labels as in the sheet (e.g. 21.12). A name without a
 * colon is ignored, so write "מאור:" for a guard with no weeks yet.
 */
export function parseTrackerImport(text) {
  const entries = [];
  const re = /([\u0590-\u05FFA-Za-z]+(?:[ \u00A0][\u0590-\u05FFA-Za-z]+)*)\s*:|(\d{1,2}\.\d{1,2})/g;
  let current = null;
  let m;
  while ((m = re.exec(String(text || ""))) !== null) {
    if (m[1] !== undefined) {
      current = { name: m[1].trim(), weeks: [] };
      entries.push(current);
    } else if (current && !current.weeks.includes(m[2])) {
      current.weeks.push(m[2]);
    }
  }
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

/**
 * Sort key for a day.month label: a timestamp near today. Months Sep-Dec are
 * treated as late year, Jan-Jul as the following year, matching the guard
 * season; a label more than ~6 months in the future counts as last year.
 */
export function weekLabelToSortKey(label, now) {
  const m = String(label || "").match(/^(\d{1,2})\.(\d{1,2})$/);
  if (!m) return null;
  const ref = now || new Date();
  const year = ref.getFullYear();
  let best = null;
  for (const y of [year - 1, year, year + 1]) {
    const t = new Date(y, Number(m[2]) - 1, Number(m[1])).getTime();
    if (best === null || Math.abs(t - ref.getTime()) < Math.abs(best - ref.getTime())) best = t;
  }
  return best;
}

export function latestWeekLabel(weeks, now) {
  let best = null;
  let bestKey = -Infinity;
  (weeks || []).forEach((w) => {
    const k = weekLabelToSortKey(w, now);
    if (k !== null && k > bestKey) { bestKey = k; best = w; }
  });
  return best;
}

/**
 * Display order for the tracker: fewest completions first; within equal
 * counts, the guard whose last completed week is oldest first (never = first);
 * original order as the final tiebreak.
 */
export function sortTrackerForDisplay(tracker, now) {
  return (tracker || [])
    .map((entry, index) => {
      const keys = entry.weeks
        .map((w) => weekLabelToSortKey(w, now))
        .filter((k) => k !== null);
      return { entry, index, count: entry.weeks.length, last: keys.length ? Math.max(...keys) : -Infinity };
    })
    .sort((a, b) => (a.count - b.count) || (a.last - b.last) || (a.index - b.index))
    .map((x) => x.entry);
}

export function renderTrackerTable(tracker, currentWeekLabel) {
  const sorted = sortTrackerForDisplay(tracker);
  let html = `<table class="summary-table tracker-table"><thead><tr><th>מס'</th><th>שומר</th><th>השלים 5</th><th>פעם אחרונה</th><th></th></tr></thead><tbody>`;
  if (!sorted.length) {
    html += `<tr><td colspan="5">אין שומרים עדיין. הוסף שומר או ייבא מהגיליון.</td></tr>`;
  }
  sorted.forEach((entry, i) => {
    const count = entry.weeks.length;
    const rowClass = count >= 2 ? "shifts-5-count" : (count === 0 ? "low-shifts" : "");
    const latest = latestWeekLabel(entry.weeks);
    const weeks = latest === null
      ? "—"
      : (latest === currentWeekLabel ? `<strong>${this.escapeHtml(latest)}</strong>` : this.escapeHtml(latest));
    html += `<tr class="${rowClass}" data-guard="${this.escapeHtml(entry.name)}"><td>${i + 1}</td><td>${this.escapeHtml(entry.name)}</td><td>${count}</td><td style="font-size:.82rem">${weeks}</td><td><button type="button" class="tracker-remove" data-guard="${this.escapeHtml(entry.name)}" aria-label="הסר ${this.escapeHtml(entry.name)}">✕</button></td></tr>`;
  });
  html += `</tbody></table>`;
  return html;
}

export function renderWeeklySummary() {
  const content = this.el.weeklySummaryContent;
  if (!content) return;
  const mondayIso = getWeekMondayIso(this.el.startDate.value);
  const currentWeekLabel = formatDayMonth(mondayIso);

  const tracker = loadTracker();
  let html = `<h3 class="tracker-title">מעקב השלמת 5 משמרות</h3>`;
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
