// Ersetzt Kürzel (z. B. ";story") beim Tippen durch den Textbaustein
// und fügt Bausteine aus dem Kontextmenü ein.
(() => {
  if (window.__textbausteineLoaded) return;
  window.__textbausteineLoaded = true;

  let templates = [];
  let inserting = false;

  browser.storage.local.get("templates").then(({ templates: t }) => {
    templates = Array.isArray(t) ? t : [];
  });
  browser.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes.templates) templates = changes.templates.newValue || [];
  });

  function isTextField(el) {
    if (!el) return false;
    if (el.tagName === "TEXTAREA") return true;
    if (el.tagName === "INPUT") {
      return ["text", "search", "url", ""].includes((el.getAttribute("type") || "").toLowerCase());
    }
    return false;
  }

  function editableRoot(el) {
    while (el && el.nodeType !== Node.ELEMENT_NODE) el = el.parentNode;
    return el && el.isContentEditable ? el : null;
  }

  function findTemplate(textBeforeCaret) {
    let best = null;
    for (const t of templates) {
      if (t.trigger && textBeforeCaret.endsWith(t.trigger)) {
        if (!best || t.trigger.length > best.trigger.length) best = t;
      }
    }
    return best;
  }

  function escapeHtml(s) {
    return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  // Textarea / Input: Bereich [start, end) durch text ersetzen.
  function insertIntoField(el, text, start, end) {
    el.focus();
    el.setSelectionRange(start, end);
    let ok = false;
    try {
      ok = el.ownerDocument.execCommand("insertText", false, text); // erhält Undo
    } catch (_) { /* Fallback unten */ }
    if (!ok) {
      el.setRangeText(text, start, end, "end");
      el.dispatchEvent(new Event("input", { bubbles: true }));
    }
  }

  // Contenteditable (z. B. visueller Jira-Editor): aktuelle Auswahl durch text ersetzen.
  function insertIntoEditable(doc, text) {
    const html = escapeHtml(text).replace(/\r?\n/g, "<br>");
    let ok = false;
    try {
      ok = doc.execCommand("insertHTML", false, html);
    } catch (_) { /* Fallback unten */ }
    if (!ok) {
      const sel = doc.getSelection();
      if (!sel.rangeCount) return;
      const range = sel.getRangeAt(0);
      range.deleteContents();
      const node = doc.createTextNode(text);
      range.insertNode(node);
      range.setStartAfter(node);
      range.collapse(true);
      sel.removeAllRanges();
      sel.addRange(range);
    }
  }

  function withGuard(fn) {
    inserting = true;
    try { fn(); } finally { inserting = false; }
  }

  document.addEventListener("input", (e) => {
    if (inserting || e.isComposing || !templates.length) return;
    const el = e.target;

    if (isTextField(el)) {
      const pos = el.selectionStart;
      if (pos == null || pos !== el.selectionEnd) return;
      const t = findTemplate(el.value.slice(0, pos));
      if (t) withGuard(() => insertIntoField(el, t.text, pos - t.trigger.length, pos));
      return;
    }

    const doc = el.ownerDocument || document;
    const sel = doc.getSelection();
    if (!sel || !sel.isCollapsed || !sel.rangeCount) return;
    const node = sel.anchorNode;
    if (!node || node.nodeType !== Node.TEXT_NODE || !editableRoot(node)) return;
    const offset = sel.anchorOffset;
    const t = findTemplate(node.data.slice(0, offset));
    if (!t) return;
    withGuard(() => {
      const range = doc.createRange();
      range.setStart(node, offset - t.trigger.length);
      range.setEnd(node, offset);
      sel.removeAllRanges();
      sel.addRange(range);
      insertIntoEditable(doc, t.text);
    });
  }, true);

  browser.runtime.onMessage.addListener((msg) => {
    if (!msg || msg.type !== "insert") return;
    const el = document.activeElement;
    if (isTextField(el)) {
      withGuard(() => insertIntoField(el, msg.text, el.selectionStart, el.selectionEnd));
    } else if (el && el.isContentEditable) {
      withGuard(() => insertIntoEditable(document, msg.text));
    }
  });
})();
