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
    flash("Gespeichert");
  }, 400);
}

function warnings() {
  const sections = list.querySelectorAll(".tpl");
  templates.forEach((t, i) => {
    const msgs = [];
    if (t.trigger) {
      if (/\s/.test(t.trigger)) msgs.push("Das Kürzel darf keine Leerzeichen enthalten.");
      if (templates.some((o, j) => j !== i && o.trigger === t.trigger)) msgs.push("Dieses Kürzel ist doppelt vergeben.");
      const longer = templates.find((o, j) => j !== i && o.trigger && o.trigger !== t.trigger && o.trigger.startsWith(t.trigger));
      if (longer) msgs.push(`„${t.trigger}“ löst schon aus, bevor „${longer.trigger}“ fertig getippt ist.`);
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
      if (!confirm(`„${t.name || t.trigger || "Baustein"}“ löschen?`)) return;
      templates = templates.filter((x) => x !== t);
      render();
      save();
    });
    list.appendChild(node);
  });
  warnings();
}

document.getElementById("add").addEventListener("click", () => {
  templates.push({ id: newId(), name: "Neuer Baustein", trigger: ";", text: "" });
  render();
  save();
  list.lastElementChild.querySelector(".name").select();
});

document.getElementById("export").addEventListener("click", () => {
  const data = JSON.stringify({ format: "textbausteine", version: 1, templates }, null, 2);
  const url = URL.createObjectURL(new Blob([data], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `textbausteine-${new Date().toISOString().slice(0, 10)}.json`;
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
    if (!Array.isArray(incoming)) throw new Error("Keine Bausteine gefunden.");
    const clean = incoming
      .filter((t) => t && typeof t.text === "string")
      .map((t) => ({ id: newId(), name: String(t.name || ""), trigger: String(t.trigger || "").trim(), text: t.text }));
    const replace = confirm(`${clean.length} Bausteine gefunden.\n\nOK = vorhandene Bausteine ersetzen\nAbbrechen = hinzufügen (gleiche Kürzel werden überschrieben)`);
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
    flash(`${clean.length} Bausteine importiert`);
  } catch (err) {
    alert("Import fehlgeschlagen: " + err.message);
  }
});

browser.storage.local.get("templates").then(({ templates: t }) => {
  templates = Array.isArray(t) ? t : [];
  render();
});
