/**
 * Weekly summary — aggregate totals only, no per-person breakdown.
 * Summarizes the schedule currently loaded in the app (any week the user loads).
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

function toIsoLocal(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function todayIsoLocal() {
  return toIsoLocal(new Date());
}

export function renderWeeklySummary() {
  const content = this.el.weeklySummaryContent;
  if (!content) return;
  const parsed = this.Store.getState().parsedData;
  const hasSchedule = !!(parsed && Array.isArray(parsed.data) && this.matrixHasAssignments(parsed.data));
  if (!hasSchedule) {
    content.innerHTML = `<p class="subtle">אין סידור טעון כרגע. טען שבוע מהענן או סדר שבוע חדש, ואז פתח את הסיכום שוב.</p>`;
    return;
  }
  const insights = this.calculateScheduleInsights(parsed.data, parsed.days);
  const { totalShifts, reachedTarget } = summarizeShiftCounts(insights.allShifts, this.C.RULES.MAX_ALLOWED);
  const mondayIso = getWeekMondayIso(this.el.startDate.value);
  const weekEndIso = addDaysIso(mondayIso, 6);
  const completed = !!(weekEndIso && todayIsoLocal() > weekEndIso);
  content.innerHTML = `
    <div class="summary-bar">
      <div class="summary-card"><span class="label">שבוע של יום שני</span><span class="value">${formatIsoLocal(mondayIso)}</span></div>
      <div class="summary-card"><span class="label">סך המשמרות</span><span class="value">${totalShifts}</span></div>
      <div class="summary-card"><span class="label">הגיעו ל־${this.C.RULES.MAX_ALLOWED} משמרות</span><span class="value">${reachedTarget}</span></div>
    </div>
    <p class="subtle">${completed ? "השבוע הסתיים." : "השבוע עוד לא הסתיים — המספרים לפי הסידור שטעון עכשיו."} סיכום מצטבר בלבד, ללא פירוט אישי.</p>`;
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
