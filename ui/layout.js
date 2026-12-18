export function cacheDom() {
  [
    "startDate","startDateLabel","googleSheetUrl","fetchStatus","guardButtonsContainer",
    "quickFetchButton","autoScheduleButton","saveToCloudButton","loadFromCloudButton","cloudMenuButton","cloudMenu",
    "weeklySummaryButton","weeklySummaryPanel","weeklySummaryClose","weeklySummaryContent",
    "downloadHtmlButton","downloadMenuButton","downloadMenu","downloadImageButton","openSheetButton","btnExcelUpdate","btnExcelClear",
    "openShiftReqBtn","shiftReqPanel","shiftReqClose","shiftReqScopeWeek",
    "weekStartSelect","shiftReqGrid","statusBanner","resultsContainer",
    "excel-grid","toggleGuardPickerButton","guardPickerPanel",
    "toggleUrlButton","urlInputWrap","autoMode"
  ].forEach((id) => {
    this.el[id] = document.getElementById(id);
  });
}

function runAppAction(app, fn) {
  try {
    fn.call(app);
  } catch (err) {
    console.error(err);
    app.showStatus?.(`שגיאה: ${err?.message || err}`, "error");
  }
}

function bindClick(app, el, fn) {
  if (!el) return;
  el.addEventListener("click", (e) => {
    e.preventDefault();
    runAppAction(app, fn);
  });
}

function setupDropdownMenu(app, btn, menu, wrapSelector) {
  if (!btn || !menu) return;
  const items = () => Array.from(menu.querySelectorAll("button"));
  const openMenu = (focusFirst = false) => {
    menu.hidden = false;
    btn.setAttribute("aria-expanded", "true");
    if (focusFirst) items()[0]?.focus();
  };
  const closeMenu = (focusButton = false) => {
    if (menu.hidden) return;
    menu.hidden = true;
    btn.setAttribute("aria-expanded", "false");
    if (focusButton) btn.focus();
  };

  btn.addEventListener("click", (e) => {
    e.preventDefault();
    if (menu.hidden) openMenu(true);
    else closeMenu(true);
  });
  btn.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown" || e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      openMenu(true);
    }
  });
  menu.addEventListener("keydown", (e) => {
    const list = items();
    const idx = list.indexOf(document.activeElement);
    if (e.key === "Escape") {
      e.preventDefault();
      closeMenu(true);
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      list[(idx + 1) % list.length]?.focus();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      list[(idx - 1 + list.length) % list.length]?.focus();
    } else if (e.key === "Home") {
      e.preventDefault();
      list[0]?.focus();
    } else if (e.key === "End") {
      e.preventDefault();
      list[list.length - 1]?.focus();
    } else if (e.key === "Tab") {
      closeMenu();
    }
  });
  menu.addEventListener("click", (e) => {
    if (e.target.closest("button")) closeMenu();
  });
  document.addEventListener("click", (e) => {
    if (!menu.hidden && !e.target.closest(wrapSelector)) closeMenu();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !menu.hidden) closeMenu(true);
  });
}

export function bindEvents() {
  const app = this;

  setupDropdownMenu(app, app.el.downloadMenuButton, app.el.downloadMenu, ".download-menu-wrap");
  setupDropdownMenu(app, app.el.cloudMenuButton, app.el.cloudMenu, ".cloud-menu-wrap");

  bindClick(app, app.el.autoScheduleButton, () => app.autoSchedule());
  bindClick(app, app.el.btnExcelUpdate, () => app.updateScheduleFromGrid());
  bindClick(app, app.el.btnExcelClear, () => {
    app.pushUndoSnapshot();
    app.ExcelGrid?.clear?.();
    app.Store.setState({
      excelMatrix: app.state.excelMatrix,
      availabilityMatrix: app.state.availabilityMatrix,
      parsedData: null,
    });
    app.persistFullState();
  });
  bindClick(app, app.el.quickFetchButton, () => app.fetchFromGoogleSheet());
  bindClick(app, app.el.downloadHtmlButton, () => app.downloadHtmlTable());
  bindClick(app, app.el.downloadImageButton, () => { void app.downloadImageTable(); });
  bindClick(app, app.el.openSheetButton, () => window.open(app.C.SHEET_URL, "_blank", "noopener,noreferrer"));
  bindClick(app, app.el.weeklySummaryButton, () => app.toggleWeeklySummaryPanel());
  bindClick(app, app.el.weeklySummaryClose, () => app.closeWeeklySummaryPanel());
  app.el.weeklySummaryContent?.addEventListener("click", (e) => {
    if (e.target.closest("#trackerAddGuard")) {
      runAppAction(app, () => app.addTrackerGuardPrompt());
      return;
    }
    if (e.target.closest("#trackerImportApply")) {
      runAppAction(app, () => app.applyTrackerImport());
      return;
    }
    const removeBtn = e.target.closest(".tracker-remove");
    if (removeBtn) {
      runAppAction(app, () => app.removeTrackerGuardByName(removeBtn.dataset.guard));
      return;
    }
    const tr = e.target.closest("tr[data-guard]");
    if (tr) runAppAction(app, () => app.toggleTrackerFor(tr.dataset.guard));
  });
  bindClick(app, app.el.saveToCloudButton, () => app.saveToCloud());
  bindClick(app, app.el.loadFromCloudButton, () => app.loadFromCloud());
  bindClick(app, app.el.toggleGuardPickerButton, () => {
    if (!app.el.guardPickerPanel) return;
    const open = app.el.guardPickerPanel.classList.toggle("open");
    app.el.toggleGuardPickerButton?.setAttribute("aria-expanded", String(open));
  });
  bindClick(app, app.el.toggleUrlButton, () => {
    if (!app.el.urlInputWrap) return;
    const open = app.el.urlInputWrap.classList.toggle("open");
    if (app.el.toggleUrlButton) {
      app.el.toggleUrlButton.textContent = open ? "🔗 סגור URL" : "🔗 URL";
    }
  });

  app.el.startDate?.addEventListener("change", () => {
    runAppAction(app, () => {
      app.pushUndoSnapshot();
      app.updateStartDateLabelBySetting();
      app.refreshAfterDataChange();
      app.Store.setState({ startDate: app.el.startDate.value });
      app.persistFullState();
    });
  });

  document.addEventListener("mouseover", (e) => {
    const bubble = e.target.closest(".person");
    if (bubble && !app.state.lockedName) app.updateHighlights(bubble.textContent.trim());
  }, { passive: true });

  document.addEventListener("mouseout", (e) => {
    if (e.target.closest(".person") && !app.state.lockedName) app.updateHighlights(null);
  }, { passive: true });

  document.addEventListener("click", (e) => {
    if (e.target.closest("button")) return;

    const bubble = e.target.closest(".person");
    if (bubble) {
      const scheduleCell = bubble.closest('#scheduleTable td[contenteditable="plaintext-only"]');
      if (scheduleCell) {
        e.preventDefault();
        app.startCellEditing(scheduleCell);
        return;
      }
      const name = bubble.textContent.trim();
      const newName = app.state.lockedName === name ? null : name;
      app.state.lockedName = newName;
      app.Store.setState({ lockedName: newName });
      app.persistFullState();
      return;
    }

    const emptyScheduleCell = e.target.closest('#scheduleTable td[contenteditable="plaintext-only"]');
    if (emptyScheduleCell && !emptyScheduleCell.querySelector(".person")) {
      e.preventDefault();
      app.startCellEditing(emptyScheduleCell);
      return;
    }

    const isUi = !!(e.target.closest("input") || e.target.closest("select") || e.target.closest("a"));
    if (!isUi) {
      app.state.lockedName = null;
      app.Store.setState({ lockedName: null });
      app.persistFullState();
    }
  }, { passive: false });

  document.addEventListener("keydown", (e) => {
    const mod = e.ctrlKey || e.metaKey;
    if (e.key === "Escape") {
      app.state.lockedName = null;
      app.Store.setState({ lockedName: null });
      app.persistFullState();
      return;
    }
    if (mod && !e.shiftKey && (e.key === "z" || e.key === "Z")) {
      e.preventDefault();
      app.undo();
      return;
    }
    if (mod && ((e.key === "y" || e.key === "Y") || (e.shiftKey && (e.key === "z" || e.key === "Z")))) {
      e.preventDefault();
      app.redo();
    }
  });

  document.addEventListener("beforeinput", (e) => {
    if (e.inputType === "insertParagraph" && e.target?.isContentEditable) {
      e.preventDefault();
      app.insertPlainTextAtCursor("\n");
    }
  }, { passive: false });

  document.addEventListener("paste", (e) => {
    if (e.target?.isContentEditable) {
      const text = e.clipboardData?.getData("text/plain");
      if (!text) return;
      e.preventDefault();
      app.insertPlainTextAtCursor(text);
    }
  }, { passive: false });
}
