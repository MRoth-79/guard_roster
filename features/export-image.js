// שמירת טבלת המשמרות כתמונת PNG — הורדה מקומית בלבד (לצירוף ידני ב־WhatsApp).
// הטבלה מצוירת ישירות על <canvas> לפי המיקומים והסגנונות של הטבלה החיה,
// כך שהתמונה כוללת את כל השבוע גם כשהטבלה על המסך גוללת לצדדים.

const IMAGE_SCALE = 2;
const IMAGE_PADDING_PX = 8;

function splitTopLevel(s) {
  const parts = [];
  let depth = 0;
  let cur = "";
  for (const ch of s) {
    if (ch === "(") depth += 1;
    if (ch === ")") depth -= 1;
    if (ch === "," && depth === 0) {
      parts.push(cur);
      cur = "";
    } else {
      cur += ch;
    }
  }
  parts.push(cur);
  return parts.map((p) => p.trim()).filter(Boolean);
}

function parseLinearGradient(value) {
  const m = /^linear-gradient\((.*)\)$/.exec(String(value || "").trim());
  if (!m) return null;
  const parts = splitTopLevel(m[1]);
  let angle = 180;
  if (parts.length && /deg\s*$/.test(parts[0])) angle = parseFloat(parts.shift());
  const stops = parts.map((p) => {
    const sm = /^(rgba?\([^)]*\)|#[0-9a-fA-F]{3,8}|[a-zA-Z]+)\s*(.*)$/.exec(p);
    if (!sm) return null;
    const tail = sm[2].trim();
    const pos = /%$/.test(tail) ? parseFloat(tail) / 100 : null;
    return { color: sm[1], pos };
  }).filter(Boolean);
  return stops.length >= 2 ? { angle, stops } : null;
}

function makeFill(ctx, cs, x, y, w, h) {
  const grad = parseLinearGradient(cs.backgroundImage);
  if (grad) {
    const a = (grad.angle * Math.PI) / 180;
    const dx = Math.sin(a);
    const dy = -Math.cos(a);
    const len = Math.abs(w * dx) + Math.abs(h * dy);
    const cx = x + w / 2;
    const cy = y + h / 2;
    const g = ctx.createLinearGradient(cx - (dx * len) / 2, cy - (dy * len) / 2, cx + (dx * len) / 2, cy + (dy * len) / 2);
    grad.stops.forEach((s, i) => {
      const pos = s.pos != null ? s.pos : i / (grad.stops.length - 1);
      g.addColorStop(Math.min(1, Math.max(0, pos)), s.color);
    });
    return g;
  }
  const bg = cs.backgroundColor;
  if (bg && bg !== "transparent" && bg !== "rgba(0, 0, 0, 0)") return bg;
  return null;
}

function roundedRectPath(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function parseFont(cs) {
  const size = parseFloat(cs.fontSize) || 14;
  const weight = cs.fontWeight || "400";
  const style = cs.fontStyle === "italic" ? "italic " : "";
  const family = cs.fontFamily || "sans-serif";
  let lineHeight = parseFloat(cs.lineHeight);
  if (!Number.isFinite(lineHeight)) lineHeight = size * 1.2;
  return { font: `${style}${weight} ${size}px ${family}`, size, lineHeight };
}

function applyShadow(ctx, shadowValue, fallback) {
  const value = shadowValue && shadowValue !== "none" ? shadowValue : fallback;
  if (!value) return false;
  const colorMatch = /rgba?\([^)]*\)|#[0-9a-fA-F]{3,8}/.exec(value);
  const nums = (value.match(/-?\d+(?:\.\d+)?px/g) || []).map(parseFloat);
  ctx.shadowColor = colorMatch ? colorMatch[0] : "rgba(0,0,0,0.16)";
  ctx.shadowOffsetX = nums[0] || 0;
  ctx.shadowOffsetY = nums[1] || 0;
  ctx.shadowBlur = nums[2] || 0;
  return true;
}

function clearShadow(ctx) {
  ctx.shadowColor = "transparent";
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 0;
  ctx.shadowBlur = 0;
}

function drawTextInRect(ctx, text, rect, cs, opts = {}) {
  const raw = String(text || "").replace(/ /g, " ").trim();
  if (!raw) return;
  const { font, lineHeight: baseLineHeight } = parseFont(cs);
  ctx.fillStyle = cs.color || "#000";
  const padL = parseFloat(cs.paddingLeft) || 0;
  const padR = parseFloat(cs.paddingRight) || 0;
  const innerW = Math.max(4, rect.w - padL - padR - (opts.extraInset || 0));

  // התגיות נמתחות בדיוק לרוחב הטקסט (fit-content), כך שאין להן מרווח מדידה;
  // כשמדידת הקנבס רחבה מעט מפריסת הדף (למשל במכשירים מסוימים), מקטינים את
  // הגופן בהדרגה עד שהטקסט נכנס בשלמותו, במקום לקצוץ מיד לאליפסיס.
  const MIN_FONT_SCALE = 0.55;
  const baseFontSize = parseFloat((/(\d+(?:\.\d+)?)px/.exec(font) || [])[1]) || 14;
  let fontScale = 1;
  let lineHeight = baseLineHeight;

  const applyFontScale = () => {
    ctx.font = font.replace(/(\d+(?:\.\d+)?)px/, `${(baseFontSize * fontScale).toFixed(2)}px`);
    lineHeight = baseLineHeight * fontScale;
  };

  // גלישת מילים לפי הרוחב הפנימי הזמין
  const wrapWords = () => {
    const wrapped = [];
    raw.split("\n").forEach((part) => {
      const words = part.split(/\s+/).filter(Boolean);
      let line = "";
      words.forEach((word) => {
        const candidate = line ? `${line} ${word}` : word;
        if (ctx.measureText(candidate).width <= innerW || !line) {
          line = candidate;
        } else {
          wrapped.push(line);
          line = word;
        }
      });
      if (line) wrapped.push(line);
    });
    return wrapped;
  };

  applyFontScale();
  let lines = wrapWords();
  for (let pass = 0; pass < 3; pass += 1) {
    const widest = Math.max(...lines.map((line) => ctx.measureText(line).width));
    if (widest <= innerW) break;
    fontScale = Math.max(MIN_FONT_SCALE, fontScale * (innerW / widest) * 0.97);
    applyFontScale();
    lines = wrapWords();
    if (fontScale === MIN_FONT_SCALE) break;
  }

  // אליפסיס רק כמוצא אחרון, אם גם הגופן המוקטן עדיין גולש
  const clipped = lines.map((line) => {
    if (ctx.measureText(line).width <= innerW) return line;
    let t = line;
    while (t.length > 1 && ctx.measureText(`${t}…`).width > innerW) t = t.slice(0, -1);
    return `${t}…`;
  });

  const align = cs.textAlign || "center";
  let x;
  ctx.textAlign = "center";
  if (align === "right" || align === "start") {
    ctx.textAlign = "right";
    x = rect.x + rect.w - padR;
  } else if (align === "left" || align === "end") {
    ctx.textAlign = "left";
    x = rect.x + padL;
  } else {
    x = rect.x + rect.w / 2;
  }

  const totalH = clipped.length * lineHeight;
  let y = rect.y + rect.h / 2 - totalH / 2 + lineHeight / 2;
  ctx.textBaseline = "middle";
  const hadShadow = applyShadow(ctx, cs.textShadow, null);
  clipped.forEach((line) => {
    ctx.fillText(line, x, y);
    y += lineHeight;
  });
  if (hadShadow) clearShadow(ctx);
}

function hasOnlyBreakChildren(el) {
  return Array.from(el.children).every((c) => c.tagName === "BR");
}

export async function downloadImageTable() {
  try {
    const startDate = this.el.startDate?.value;
    const table = this.el.resultsContainer?.querySelector("#scheduleTable");
    if (!startDate || !table) {
      alert("בחר תאריך וסדר משמרות לפני שמירת התמונה.");
      return;
    }

    await (document.fonts?.ready || Promise.resolve());

    // תאי sticky (כותרת בעמודה ראשונה בדסקטופ) מדווחים מיקום מוזז כשהעמוד גלול —
    // מנטרלים זמנית כדי למדוד את המיקומים האמיתיים בטבלה.
    const stickies = [];
    table.querySelectorAll("th, td").forEach((el) => {
      if (getComputedStyle(el).position === "sticky") {
        stickies.push([el, el.style.position]);
        el.style.position = "static";
      }
    });

    const tableRect = table.getBoundingClientRect();
    const width = Math.ceil(tableRect.width);
    const height = Math.ceil(tableRect.height);
    if (!width || !height) {
      alert("לא נמצאה טבלת משמרות לשמירה.");
      return;
    }

    const scale = IMAGE_SCALE;
    const pad = IMAGE_PADDING_PX;
    const canvas = document.createElement("canvas");
    canvas.width = Math.round((width + pad * 2) * scale);
    canvas.height = Math.round((height + pad * 2) * scale);
    const ctx = canvas.getContext("2d");
    ctx.scale(scale, scale);
    ctx.direction = "rtl";

    const rel = (el) => {
      const r = el.getBoundingClientRect();
      return { x: r.left - tableRect.left + pad, y: r.top - tableRect.top + pad, w: r.width, h: r.height };
    };
    const radius = parseFloat(getComputedStyle(table).borderTopLeftRadius) || 0;

    // גזירה לפינות המעוגלות של הטבלה
    ctx.save();
    roundedRectPath(ctx, pad, pad, width, height, radius);
    ctx.clip();
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(pad, pad, width, height);

    // מעבר 1: רקעים של קבוצות שורות ושורות (למשל גרדיינט הכותרת על thead) ואז תאים
    table.querySelectorAll("thead, tbody, tfoot, tr").forEach((band) => {
      const rect = rel(band);
      const fill = makeFill(ctx, getComputedStyle(band), rect.x, rect.y, rect.w, rect.h);
      if (fill) {
        ctx.fillStyle = fill;
        ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
      }
    });
    const cells = table.querySelectorAll("th, td");
    cells.forEach((cell) => {
      const rect = rel(cell);
      const cs = getComputedStyle(cell);
      const fill = makeFill(ctx, cs, rect.x, rect.y, rect.w, rect.h);
      if (fill) {
        ctx.fillStyle = fill;
        ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
      }
    });
    cells.forEach((cell) => {
      const rect = rel(cell);
      const cs = getComputedStyle(cell);
      const bw = parseFloat(cs.borderTopWidth) || 0;
      if (bw > 0 && cs.borderTopStyle !== "none") {
        ctx.strokeStyle = cs.borderTopColor || "#d7e3e0";
        ctx.lineWidth = bw;
        ctx.setLineDash(cs.borderTopStyle === "dashed" ? [6, 4] : []);
        ctx.strokeRect(rect.x + bw / 2, rect.y + bw / 2, rect.w - bw, rect.h - bw);
        ctx.setLineDash([]);
      }
    });

    // מעבר 2: בועיות שמות ובאדג'ים
    table.querySelectorAll(".person, .badge").forEach((el) => {
      const rect = rel(el);
      const cs = getComputedStyle(el);
      const rr = parseFloat(cs.borderTopLeftRadius) || 0;
      const fill = makeFill(ctx, cs, rect.x, rect.y, rect.w, rect.h);
      applyShadow(ctx, null, el.classList.contains("person") ? "rgba(0,0,0,0.16) 0px 6px 14px" : null);
      if (fill) {
        ctx.fillStyle = fill;
        roundedRectPath(ctx, rect.x, rect.y, rect.w, rect.h, rr);
        ctx.fill();
      }
      clearShadow(ctx);
      const bw = parseFloat(cs.borderTopWidth) || 0;
      if (bw > 0 && cs.borderTopStyle !== "none" && cs.borderTopColor !== "transparent") {
        ctx.strokeStyle = cs.borderTopColor;
        ctx.lineWidth = bw;
        ctx.setLineDash(cs.borderTopStyle === "dashed" ? [6, 4] : []);
        roundedRectPath(ctx, rect.x + bw / 2, rect.y + bw / 2, rect.w - bw, rect.h - bw, rr);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    });

    // מעבר 3: טקסטים (תאי כותרת, שעות, שמות, באדג'ים, תא בעריכה)
    table.querySelectorAll("th, td, span").forEach((el) => {
      if (el.children.length && !hasOnlyBreakChildren(el)) return;
      const text = (el.innerText || "").trim();
      if (!text) return;
      const cs = getComputedStyle(el);
      const rect = rel(el);
      ctx.save();
      if (el.classList.contains("person") || el.classList.contains("badge")) {
        roundedRectPath(ctx, rect.x, rect.y, rect.w, rect.h, parseFloat(cs.borderTopLeftRadius) || 0);
        ctx.clip();
      }
      const opts = el.classList.contains("person") || el.classList.contains("badge")
        ? { extraInset: (parseFloat(cs.borderTopWidth) || 0) * 2 }
        : {};
      drawTextInRect(ctx, text, rect, cs, opts);
      ctx.restore();
    });

    ctx.restore();

    stickies.forEach(([el, prev]) => { el.style.position = prev; });

    // מסגרת חיצונית שחורה + טבעת, כמו בטבלה על המסך
    const tableCs = getComputedStyle(table);
    const outerBw = parseFloat(tableCs.borderTopWidth) || 0;
    if (outerBw > 0) {
      ctx.strokeStyle = tableCs.borderTopColor || "#000";
      ctx.lineWidth = outerBw;
      roundedRectPath(ctx, pad + outerBw / 2, pad + outerBw / 2, width - outerBw, height - outerBw, Math.max(0, radius - outerBw / 2));
      ctx.stroke();
      if (tableCs.boxShadow && tableCs.boxShadow !== "none") {
        ctx.lineWidth = 2;
        roundedRectPath(ctx, pad - 1, pad - 1, width + 2, height + 2, radius + 1);
        ctx.stroke();
      }
    }

    const pngBlob = await new Promise((resolve, reject) => {
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("png-encode-failed"))), "image/png");
    });
    const url = URL.createObjectURL(pngBlob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `sidur_${startDate}.png`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch (err) {
    console.error(err);
    alert("שמירת התמונה נכשלה. נסה שוב.");
  }
}
