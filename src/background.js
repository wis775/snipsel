/* global DEFAULT_TEMPLATES, I18N */
const ROOT_MENU = "sn-root";

async function getTemplates() {
  const { templates } = await browser.storage.local.get("templates");
  return Array.isArray(templates) ? templates : [];
}

async function ensureDefaults() {
  const { templates } = await browser.storage.local.get("templates");
  if (!Array.isArray(templates)) {
    const lang = await I18N.load();
    await browser.storage.local.set({ templates: DEFAULT_TEMPLATES[lang] || DEFAULT_TEMPLATES.en });
  }
}

async function rebuildMenus() {
  await I18N.load();
  await browser.menus.removeAll();
  const templates = await getTemplates();
  browser.menus.create({ id: ROOT_MENU, title: I18N.t("menuInsert"), contexts: ["editable"] });
  for (const t of templates) {
    browser.menus.create({
      id: "sn:" + t.id,
      parentId: ROOT_MENU,
      title: t.trigger ? `${t.name}   (${t.trigger})` : t.name,
      contexts: ["editable"]
    });
  }
  if (templates.length) {
    browser.menus.create({ id: "sn-sep", parentId: ROOT_MENU, type: "separator", contexts: ["editable"] });
  }
  browser.menus.create({ id: "sn-options", parentId: ROOT_MENU, title: I18N.t("menuManage"), contexts: ["editable"] });
}

browser.menus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId === "sn-options") {
    browser.runtime.openOptionsPage();
    return;
  }
  if (typeof info.menuItemId !== "string" || !info.menuItemId.startsWith("sn:")) return;
  const id = info.menuItemId.slice(3);
  const t = (await getTemplates()).find((x) => x.id === id);
  if (!t || !tab) return;
  const frameId = info.frameId ?? 0;
  const msg = { type: "insert", text: t.text };
  try {
    await browser.tabs.sendMessage(tab.id, msg, { frameId });
  } catch {
    // Seite nicht freigegeben: Der Klick aufs Kontextmenü gibt kurzzeitig Zugriff
    // auf diesen Tab (activeTab), also Content-Script jetzt einspielen.
    try {
      await browser.scripting.executeScript({ target: { tabId: tab.id, frameIds: [frameId] }, files: ["content.js"] });
      await browser.tabs.sendMessage(tab.id, msg, { frameId });
    } catch (err) {
      console.warn("Snipsel: Einfügen nicht möglich", err);
    }
  }
});

browser.action.onClicked.addListener(() => browser.runtime.openOptionsPage());

// ---------- Freigegebene Seiten ----------
// Snipsel hat ab Installation keinen Seitenzugriff. Für jede Seite, die in den
// Einstellungen freigegeben wird (optionale Host-Berechtigung), wird content.js
// dynamisch registriert.
const SCRIPT_ID = "snipsel-content";

async function grantedOrigins() {
  const { origins } = await browser.permissions.getAll();
  return (origins || []).filter((o) => /^(\*|https?):\/\//.test(o) || o === "<all_urls>");
}

let syncing = Promise.resolve();
function syncContentScripts() {
  syncing = syncing.then(async () => {
    const origins = await grantedOrigins();
    const existing = await browser.scripting.getRegisteredContentScripts({ ids: [SCRIPT_ID] });
    if (existing.length) await browser.scripting.unregisterContentScripts({ ids: [SCRIPT_ID] });
    if (!origins.length) return;
    await browser.scripting.registerContentScripts([{
      id: SCRIPT_ID,
      matches: origins,
      js: ["content.js"],
      allFrames: true,
      matchOriginAsFallback: true,
      runAt: "document_idle",
      persistAcrossSessions: false
    }]);
  }).catch((err) => console.error("Snipsel: Content-Script-Registrierung fehlgeschlagen", err));
  return syncing;
}

// Bereits offene Tabs der neu freigegebenen Seiten sofort nutzbar machen.
async function injectIntoOpenTabs(origins) {
  const tabs = await browser.tabs.query({ url: origins });
  for (const tab of tabs) {
    browser.scripting.executeScript({ target: { tabId: tab.id, allFrames: true }, files: ["content.js"] })
      .catch(() => {});
  }
}

browser.permissions.onAdded.addListener(async ({ origins }) => {
  await syncContentScripts();
  if (origins && origins.length) injectIntoOpenTabs(origins).catch(() => {});
});
browser.permissions.onRemoved.addListener(() => syncContentScripts());

// Hintergrundseite (Event-Page) startet: Registrierung immer frisch aufbauen.
syncContentScripts();

browser.runtime.onInstalled.addListener(async ({ reason }) => {
  await ensureDefaults();
  await rebuildMenus();
  // Erstinstallation: Einstellungen mit Willkommensbereich öffnen (nicht bei Updates).
  if (reason === "install") {
    browser.tabs.create({ url: browser.runtime.getURL("options/options.html#welcome") });
  }
});
browser.runtime.onStartup.addListener(rebuildMenus);
browser.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && (changes.templates || changes.lang)) rebuildMenus();
});
