# Textbausteine (Firefox)

Schlanke Firefox-Erweiterung zum schnellen Einfügen von Textbausteinen, z. B. in Jira.

- **Auswahlliste:** `;` tippen öffnet eine Liste passender Bausteine, die beim Weitertippen filtert (nach Kürzel oder Name). ↑↓ wählen, Enter/Tab übernehmen, Esc schließen. Eingefügt wird erst nach dem Übernehmen.
- **Kontextmenü:** Rechtsklick in ein Textfeld → „Textbaustein einfügen“.
- **Settings-Seite:** Klick auf das Symbol in der Toolbar oder `about:addons` → Textbausteine → Einstellungen.
- **Export/Import:** als JSON-Datei auf der Settings-Seite.

Keine Abhängigkeiten, kein Build-Schritt, keine Daten verlassen den Browser (`storage.local`).

## Testen (temporär)

1. `about:debugging#/runtime/this-firefox` öffnen
2. „Temporäres Add-on laden …“ → `src/manifest.json` (oder die `.xpi`) wählen

Temporäre Add-ons verschwinden beim Neustart von Firefox.

## Dauerhaft installieren

Firefox installiert dauerhaft nur signierte Add-ons. Kostenlos geht das über
[addons.mozilla.org](https://addons.mozilla.org/developers/) als **nicht gelistetes** Add-on
(nicht öffentlich sichtbar):

```sh
npx web-ext sign --source-dir src --channel unlisted --api-key <JWT-Issuer> --api-secret <JWT-Secret>
```

Die erzeugte `.xpi` per Drag & Drop in Firefox ziehen.

## Hinweise

- Im visuellen Editor von Jira wird der Text mit Zeilenumbrüchen eingefügt, im Textmodus 1:1 (Jira-Wiki-Markup funktioniert dort).

## Lizenz

MIT
