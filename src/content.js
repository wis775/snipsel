// Zeigt beim Tippen eines Kürzels (z. B. ";st") eine Auswahlliste passender
// Textbausteine. Übernehmen mit Enter/Tab oder Klick, Esc schließt.
// Außerdem: Einfügen aus dem Kontextmenü.
(() => {
  if (window.__textbausteineLoaded) return;
  window.__textbausteineLoaded = true;

  let templates = [];
  let inserting = false;
  const HINTS = {
    en: "↑↓ choose · Enter/Tab insert · Esc close",
    de: "↑↓ wählen · Enter/Tab übernehmen · Esc schließen"
  };
  let hint = HINTS.en;
  function applyLang(setting) {
    const ui = (browser.i18n.getUILanguage() || "en").slice(0, 2).toLowerCase();
    const lang = HINTS[setting] ? setting : (HINTS[ui] ? ui : "en");
    hint = HINTS[lang];
    if (popup.foot) popup.foot.textContent = hint;
  }
  browser.storage.local.get("lang").then(({ lang }) => applyLang(lang));

  browser.storage.local.get("templates").then(({ templates: t }) => {
    templates = Array.isArray(t) ? t : [];
  });
  browser.storage.onChanged.addListener((changes, area) => {
    if (area !== "local") return;
    if (changes.templates) templates = changes.templates.newValue || [];
    if (changes.lang) applyLang(changes.lang.newValue);
  });

  // ---------- Hilfsfunktionen ----------

  function isTextField(el) {
    if (!el) return false;
    if (el.tagName === "TEXTAREA") return true;
    if (el.tagName === "INPUT") {
      return ["text", "search", "url", ""].includes((el.getAttribute("type") || "").toLowerCase());
    }
    return false;
  }

  function editableRoot(node) {
    let el = node;
    while (el && el.nodeType !== Node.ELEMENT_NODE) el = el.parentNode;
    return el && el.isContentEditable ? el : null;
  }

  function escapeHtml(s) {
    return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function withGuard(fn) {
    inserting = true;
    try { fn(); } finally { inserting = false; }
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

  // Kandidaten zum getippten Wort: Kürzel beginnt damit, oder Name enthält den Rest.
  function matches(token) {
    if (!token) return [];
    const prefixChars = new Set(templates.filter((t) => t.trigger).map((t) => t.trigger[0]));
    if (!prefixChars.has(token[0])) return [];
    const q = token.toLowerCase();
    const rest = q.slice(1);
    return templates.filter((t) => {
      const trig = (t.trigger || "").toLowerCase();
      if (trig && trig.startsWith(q)) return true;
      return trig[0] === q[0] && rest && (t.name || "").toLowerCase().includes(rest);
    });
  }

  // Pixelposition des Cursors in einem Textfeld (Spiegel-Element).
  function caretRectInField(el) {
    const doc = el.ownerDocument;
    const cs = doc.defaultView.getComputedStyle(el);
    const mirror = doc.createElement("div");
    const props = ["boxSizing", "width", "height", "overflowX", "overflowY", "borderTopWidth", "borderRightWidth",
      "borderBottomWidth", "borderLeftWidth", "paddingTop", "paddingRight", "paddingBottom", "paddingLeft",
      "fontStyle", "fontVariant", "fontWeight", "fontStretch", "fontSize", "lineHeight", "fontFamily",
      "textAlign", "textTransform", "textIndent", "letterSpacing", "wordSpacing", "tabSize"];
    for (const p of props) mirror.style[p] = cs[p];
    mirror.style.position = "absolute";
    mirror.style.visibility = "hidden";
    mirror.style.top = "0";
    mirror.style.left = "-9999px";
    mirror.style.whiteSpace = el.tagName === "TEXTAREA" ? "pre-wrap" : "pre";
    mirror.style.wordWrap = "break-word";
    mirror.textContent = el.value.slice(0, el.selectionStart);
    const marker = doc.createElement("span");
    marker.textContent = "\u200b";
    mirror.appendChild(marker);
    doc.body.appendChild(mirror);
    const r = el.getBoundingClientRect();
    const top = r.top + marker.offsetTop - el.scrollTop;
    const left = r.left + marker.offsetLeft - el.scrollLeft;
    const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.3;
    mirror.remove();
    return { left, top, bottom: top + lh };
  }

  // ---------- Auswahlliste ----------

  const popup = {
    host: null, list: null, foot: null, items: [], index: 0, ctx: null,

    ensure() {
      if (this.host && this.host.isConnected) return;
      this.host = document.createElement("div");
      this.host.style.cssText = "position:fixed;z-index:2147483647;top:0;left:0;display:none;";
      const root = this.host.attachShadow({ mode: "closed" });
      root.innerHTML = `
        <style>
          /* Systemfarben wie im nativen Kontextmenü (Menu, SelectedItem), folgen hell/dunkel automatisch. */
          :host { color-scheme: light dark; }
          .box { font: menu; background: Menu; color: MenuText;
                 border: 1px solid color-mix(in srgb, MenuText 20%, transparent); border-radius: 8px;
                 box-shadow: 0 4px 16px rgba(0,0,0,.25);
                 min-width: 240px; max-width: 380px; max-height: 280px; overflow-y: auto; padding: 4px; }
          .item { display: flex; justify-content: space-between; align-items: center; gap: 16px;
                  padding: 6px 10px; border-radius: 4px; cursor: default; }
          .item .trig { opacity: .65; }
          .item.active { background: SelectedItem; color: SelectedItemText; }
          .item.active .trig { opacity: .85; }
          .foot { font-size: .85em; opacity: .6; padding: 5px 10px 3px;
                  border-top: 1px solid color-mix(in srgb, MenuText 20%, transparent); margin-top: 4px; }
        </style>
        <div class="box"><div class="list"></div><div class="foot"></div></div>`;
      this.list = root.querySelector(".list");
      this.foot = root.querySelector(".foot");
      this.foot.textContent = hint;
      // mousedown statt click, damit das Textfeld den Fokus behält
      this.list.addEventListener("mousedown", (e) => {
        const item = e.composedPath().find((n) => n.classList && n.classList.contains("item"));
        if (!item) return;
        e.preventDefault();
        this.index = Number(item.dataset.i);
        this.accept();
      });
      (document.body || document.documentElement).appendChild(this.host);
    },

    get open() { return !!(this.host && this.host.style.display !== "none"); },

    show(items, ctx, rect) {
      this.ensure();
      this.items = items;
      this.ctx = ctx;
      this.index = 0;
      this.render();
      this.host.style.display = "block";
      const vw = document.documentElement.clientWidth;
      const vh = document.documentElement.clientHeight;
      const w = this.host.offsetWidth, h = this.host.offsetHeight;
      let top = rect.bottom + 4;
      if (top + h > vh && rect.top - h - 4 > 0) top = rect.top - h - 4;
      this.host.style.top = Math.max(0, top) + "px";
      this.host.style.left = Math.max(0, Math.min(rect.left, vw - w - 4)) + "px";
    },

    render() {
      this.list.textContent = "";
      this.items.forEach((t, i) => {
        const d = document.createElement("div");
        d.className = "item" + (i === this.index ? " active" : "");
        d.dataset.i = i;
        const n = document.createElement("span");
        n.textContent = t.name || t.trigger;
        const k = document.createElement("span");
        k.className = "trig";
        k.textContent = t.trigger || "";
        d.append(n, k);
        this.list.appendChild(d);
      });
      const active = this.list.children[this.index];
      if (active) active.scrollIntoView({ block: "nearest" });
    },

    move(delta) {
      this.index = (this.index + delta + this.items.length) % this.items.length;
      this.render();
    },

    hide() {
      if (this.host) this.host.style.display = "none";
      this.ctx = null;
    },

    accept() {
      const t = this.items[this.index];
      const ctx = this.ctx;
      this.hide();
      if (!t || !ctx) return;
      withGuard(() => {
        if (ctx.kind === "field") {
          insertIntoField(ctx.el, t.text, ctx.start, ctx.end);
        } else {
          const sel = ctx.doc.getSelection();
          const range = ctx.doc.createRange();
          range.setStart(ctx.node, ctx.start);
          range.setEnd(ctx.node, ctx.end);
          sel.removeAllRanges();
          sel.addRange(range);
          insertIntoEditable(ctx.doc, t.text);
        }
      });
    }
  };

  // ---------- Ereignisse ----------

  document.addEventListener("input", (e) => {
    if (inserting || e.isComposing) return;
    if (!templates.length) { popup.hide(); return; }
    const el = e.target;
    if (el.closest && el.closest("[data-snipsel-off]")) { popup.hide(); return; }

    if (isTextField(el)) {
      const pos = el.selectionStart;
      if (pos == null || pos !== el.selectionEnd) { popup.hide(); return; }
      const token = (el.value.slice(0, pos).match(/\S+$/) || [""])[0];
      const items = matches(token);
      if (!items.length) { popup.hide(); return; }
      popup.show(items, { kind: "field", el, start: pos - token.length, end: pos }, caretRectInField(el));
      return;
    }

    const sel = document.getSelection();
    if (!sel || !sel.isCollapsed || !sel.rangeCount) { popup.hide(); return; }
    const node = sel.anchorNode;
    if (!node || node.nodeType !== Node.TEXT_NODE || !editableRoot(node)) { popup.hide(); return; }
    const offset = sel.anchorOffset;
    const token = (node.data.slice(0, offset).match(/[^\s\u00a0]+$/) || [""])[0];
    const items = matches(token);
    if (!items.length) { popup.hide(); return; }
    let r = sel.getRangeAt(0).getBoundingClientRect();
    if (!r.width && !r.height && !r.top && !r.left) r = node.parentElement.getBoundingClientRect();
    popup.show(items, { kind: "editable", doc: document, node, start: offset - token.length, end: offset },
      { left: r.left, top: r.top, bottom: r.bottom });
  }, true);

  // Tasten abfangen, bevor die Seite (z. B. Jira) sie verarbeitet.
  window.addEventListener("keydown", (e) => {
    if (!popup.open) return;
    let handled = true;
    switch (e.key) {
      case "ArrowDown": popup.move(1); break;
      case "ArrowUp": popup.move(-1); break;
      case "Enter":
      case "Tab": popup.accept(); break;
      case "Escape": popup.hide(); break;
      default:
        handled = false;
        if (["ArrowLeft", "ArrowRight", "Home", "End", "PageUp", "PageDown"].includes(e.key)) popup.hide();
    }
    if (handled) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  }, true);

  window.addEventListener("mousedown", (e) => {
    if (popup.open && e.target !== popup.host) popup.hide();
  }, true);
  window.addEventListener("blur", () => popup.hide());
  document.addEventListener("focusout", () => setTimeout(() => {
    if (popup.open && popup.ctx && popup.ctx.kind === "field" && document.activeElement !== popup.ctx.el) popup.hide();
  }, 0), true);
  window.addEventListener("scroll", (e) => {
    if (popup.open && !(popup.ctx && e.target === popup.ctx.el)) popup.hide();
  }, true);

  // ---------- Kontextmenü ----------

  browser.runtime.onMessage.addListener((msg) => {
    if (!msg || msg.type !== "insert") return;
    popup.hide();
    const el = document.activeElement;
    if (isTextField(el)) {
      withGuard(() => insertIntoField(el, msg.text, el.selectionStart, el.selectionEnd));
    } else if (el && el.isContentEditable) {
      withGuard(() => insertIntoEditable(document, msg.text));
    }
  });
})();
