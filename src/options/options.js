const list = document.getElementById("list");
const rowTpl = document.getElementById("row");
let templates = [];
let saveTimer = null;

function newId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function flash(msg) {
  const s = document.getElementById("status");
  s.textContent = msg;
  s.classList.add("show");
  clearTimeout(flash.t);
  flash.t = setTimeout(() => s.classList.remove("show"), 1500);
}

function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(async () => {
    await browser.storage.local.set({ templates });
    flash(I18N.t("optSaved"));
  }, 400);
}

function warnings() {
  const sections = list.querySelectorAll(".tpl");
  templates.forEach((t, i) => {
    const msgs = [];
    if (t.trigger) {
      if (/\s/.test(t.trigger)) msgs.push(I18N.t("optWarnSpace"));
      if (templates.some((o, j) => j !== i && o.trigger === t.trigger)) msgs.push(I18N.t("optWarnDup"));
    }
    sections[i].querySelector(".warn").textContent = msgs.join(" ");
  });
}

function render() {
  list.textContent = "";
  templates.forEach((t) => {
    const node = rowTpl.content.firstElementChild.cloneNode(true);
    const name = node.querySelector(".name");
    const trigger = node.querySelector(".trigger");
    const text = node.querySelector(".text");
    name.value = t.name || "";
    trigger.value = t.trigger || "";
    text.value = t.text || "";
    name.addEventListener("input", () => { t.name = name.value; save(); });
    trigger.addEventListener("input", () => { t.trigger = trigger.value.trim(); warnings(); save(); });
    text.addEventListener("input", () => { t.text = text.value; save(); });
    node.querySelector(".del").addEventListener("click", () => {
      if (!confirm(I18N.t("optConfirmDelete", t.name || t.trigger || I18N.t("optSnippet")))) return;
      templates = templates.filter((x) => x !== t);
      render();
      save();
    });
    list.appendChild(node);
  });
  warnings();
}

document.getElementById("add").addEventListener("click", () => {
  templates.push({ id: newId(), name: I18N.t("optDefaultName"), trigger: ";", text: "" });
  render();
  save();
  list.lastElementChild.querySelector(".name").select();
});

document.getElementById("export").addEventListener("click", () => {
  const data = JSON.stringify({ format: "snipsel", version: 1, templates }, null, 2);
  const url = URL.createObjectURL(new Blob([data], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `snipsel-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

document.getElementById("import").addEventListener("change", async (e) => {
  const file = e.target.files[0];
  e.target.value = "";
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    const incoming = Array.isArray(data) ? data : data.templates;
    if (!Array.isArray(incoming)) throw new Error(I18N.t("optImportNone"));
    const clean = incoming
      .filter((t) => t && typeof t.text === "string")
      .map((t) => ({ id: newId(), name: String(t.name || ""), trigger: String(t.trigger || "").trim(), text: t.text }));
    const replace = confirm(I18N.t("optImportConfirm", clean.length));
    if (replace) {
      templates = clean;
    } else {
      for (const t of clean) {
        const existing = t.trigger && templates.find((x) => x.trigger === t.trigger);
        if (existing) Object.assign(existing, { name: t.name, text: t.text });
        else templates.push(t);
      }
    }
    render();
    await browser.storage.local.set({ templates });
    flash(I18N.t("optImported", clean.length));
  } catch (err) {
    alert(I18N.t("optImportFailed", err.message));
  }
});

// ---------- Freigegebene Websites ----------
const siteForm = document.getElementById("site-form");
const siteInput = document.getElementById("site-input");
const siteWarn = document.getElementById("site-warn");
const siteList = document.getElementById("site-list");
const siteNone = document.getElementById("site-none");
const ALL_SITES = ["*://*/*"];

// "jira.firma.at", "https://jira.firma.at/browse/X" oder "*.firma.at" -> Match-Pattern
function toPattern(input) {
  let s = input.trim().toLowerCase();
  if (!s) return null;
  let scheme = "*";
  const m = s.match(/^(https?):\/\/(.*)$/);
  if (m) { scheme = m[1]; s = m[2]; }
  const host = s.split(/[/?#]/)[0].replace(/:\d+$/, "");
  if (!/^(\*\.)?[a-z0-9-]+(\.[a-z0-9-]+)*$/.test(host)) return null;
  return `${scheme}://${host}/*`;
}

function siteLabel(origin) {
  if (origin === "<all_urls>" || origin === "*://*/*") return I18N.t("optSitesAllLabel");
  const m = origin.match(/^(\*|https?):\/\/([^/]+)\//);
  if (!m) return origin;
  return m[1] === "*" ? m[2] : `${m[1]}://${m[2]}`;
}

async function renderSites() {
  const { origins } = await browser.permissions.getAll();
  const list = (origins || []).filter((o) => /^(\*|https?):\/\//.test(o) || o === "<all_urls>");
  siteList.textContent = "";
  for (const origin of list) {
    const li = document.createElement("li");
    const label = document.createElement("span");
    label.textContent = siteLabel(origin);
    label.title = origin;
    const del = document.createElement("button");
    del.className = "del";
    del.textContent = I18N.t("optSitesRemove");
    del.addEventListener("click", async () => {
      await browser.permissions.remove({ origins: [origin] });
      renderSites();
    });
    li.append(label, del);
    siteList.appendChild(li);
  }
  siteNone.hidden = list.length > 0;
  document.getElementById("wel-step1").classList.toggle("granted", list.length > 0);
}

// permissions.request muss direkt im Klick-Handler (vor jedem await) aufgerufen werden.
function requestSites(origins) {
  browser.permissions.request({ origins }).then((ok) => {
    if (ok) {
      siteInput.value = "";
      flash(I18N.t("optSitesGranted"));
    }
    renderSites();
  }).catch((err) => { siteWarn.textContent = err.message; });
}

siteForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const pattern = toPattern(siteInput.value);
  siteWarn.textContent = pattern ? "" : I18N.t("optSitesInvalid");
  if (pattern) requestSites([pattern]);
});
document.getElementById("site-all").addEventListener("click", () => {
  siteWarn.textContent = "";
  requestSites(ALL_SITES);
});
browser.permissions.onAdded.addListener(renderSites);
browser.permissions.onRemoved.addListener(renderSites);

// ---------- Willkommen (nach der Erstinstallation, Aufruf mit #welcome) ----------
const welcome = document.getElementById("welcome");
welcome.hidden = location.hash !== "#welcome";

function spotlight(section, field) {
  section.scrollIntoView({ behavior: "smooth", block: "center" });
  section.classList.remove("highlight");
  void section.offsetWidth; // Animation neu starten
  section.classList.add("highlight");
  field.focus({ preventScroll: true });
}
document.getElementById("wel-sites").addEventListener("click", () => {
  spotlight(document.querySelector(".sites"), siteInput);
});
document.getElementById("wel-try").addEventListener("click", () => {
  spotlight(document.querySelector(".try"), document.getElementById("try"));
});
document.getElementById("wel-close").addEventListener("click", () => {
  welcome.hidden = true;
  history.replaceState(null, "", location.pathname);
});

function translatePage(root = document) {
  root.querySelectorAll("[data-i18n]").forEach((el) => { el.textContent = I18N.t(el.dataset.i18n); });
  root.querySelectorAll("[data-i18n-placeholder]").forEach((el) => { el.placeholder = I18N.t(el.dataset.i18nPlaceholder); });
  document.documentElement.lang = I18N.lang;
}

async function applyLanguage() {
  await I18N.load();
  translatePage();
  translatePage(rowTpl.content);
  render();
  renderSites();
}

const langSelect = document.getElementById("lang");
langSelect.addEventListener("change", async () => {
  await browser.storage.local.set({ lang: langSelect.value });
  await applyLanguage();
});

(async () => {
  const { templates: t, lang } = await browser.storage.local.get(["templates", "lang"]);
  templates = Array.isArray(t) ? t : [];
  langSelect.value = lang || "auto";
  await applyLanguage();
})();
