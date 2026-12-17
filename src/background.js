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
  browser.tabs.sendMessage(tab.id, { type: "insert", text: t.text }, { frameId: info.frameId ?? 0 });
});

browser.action.onClicked.addListener(() => browser.runtime.openOptionsPage());

browser.runtime.onInstalled.addListener(async () => {
  await ensureDefaults();
  await rebuildMenus();
});
browser.runtime.onStartup.addListener(rebuildMenus);
browser.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && (changes.templates || changes.lang)) rebuildMenus();
});
