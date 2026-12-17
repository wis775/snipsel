// Kleine i18n-Hilfe: Sprache folgt dem Browser ("auto") oder der Einstellung "lang" (en/de).
const I18N = {
  lang: "en",
  messages: {},
  supported: ["en", "de"],

  resolve(setting) {
    if (this.supported.includes(setting)) return setting;
    const ui = (browser.i18n.getUILanguage() || "en").slice(0, 2).toLowerCase();
    return this.supported.includes(ui) ? ui : "en";
  },

  async load() {
    const { lang } = await browser.storage.local.get("lang");
    this.lang = this.resolve(lang);
    const res = await fetch(browser.runtime.getURL(`_locales/${this.lang}/messages.json`));
    this.messages = await res.json();
    return this.lang;
  },

  t(key, sub) {
    const m = this.messages[key];
    if (!m) return key;
    let s = m.message;
    if (sub !== undefined && m.placeholders) {
      for (const name of Object.keys(m.placeholders)) {
        s = s.split("$" + name.toUpperCase() + "$").join(String(sub));
      }
    }
    return s;
  }
};
