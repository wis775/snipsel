<p align="center">
  <img src="src/icons/icon.svg" width="72" alt="">
</p>

<h1 align="center">Snipsel</h1>

<p align="center">
  <strong>Tiny text snippets for Firefox. Type <code>;</code>, pick, done.</strong><br>
  Built for Jira comments, user stories and backlog grooming, works in any text field.
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="MIT License"></a>
  <img src="https://img.shields.io/badge/Firefox-128%2B-FF7139?logo=firefoxbrowser&logoColor=white" alt="Firefox 128+">
  <img src="https://img.shields.io/badge/dependencies-0-brightgreen.svg" alt="No dependencies">
</p>

---

## Why

Most text expanders do everything: folders, variables, sync, cloud accounts. Snipsel does one thing:
put your recurring text blocks into a text field, quickly. About 500 lines of plain JavaScript, no build step,
no tracking, no account.

## Features

- **Autocomplete on `;`** — a small list opens at the cursor and filters as you type, by shortcut or name.
  <kbd>↑</kbd> <kbd>↓</kbd> to choose, <kbd>Enter</kbd> or <kbd>Tab</kbd> to insert, <kbd>Esc</kbd> to close.
  Nothing is inserted until you confirm.
- **Context menu** — right-click any text field → *Insert snippet*.
- **Works where you type** — plain text fields, textareas and rich-text editors (e.g. Jira's visual editor).
- **Simple settings page** — add, edit and delete snippets, saved automatically, with a *Try it* field to test them right away.
- **Export / import** as JSON, for backups or moving to another machine.
- **English and German** — follows your browser language, or pick one on the settings page.
- **Follows your theme** — light and dark, using the same system colors as Firefox's own menus.
- **Private** — snippets stay in your browser (`storage.local`). No network requests.
- **Minimal permissions** — no access to any website at install. You allow the sites where `;` should work
  (e.g. your Jira) on the settings page. The context menu works on every site without extra permissions.

<p align="center">
  <img src="docs/autocomplete.png" alt="Autocomplete list after typing ;" width="320">
  &nbsp;&nbsp;
  <img src="docs/context-menu.png" alt="Context menu with snippets" width="480">
</p>

## Install

**Signed (permanent):** download `snipsel-<version>-signed.xpi` from the latest [release](../../releases/latest)
and drag it into Firefox (or open it via *about:addons* → ⚙ → *Install Add-on From File…*).
Snipsel updates itself: Firefox checks [`updates.json`](updates.json) regularly and installs new signed releases (from 1.4.2 on).

**Temporary (for testing):** open `about:debugging#/runtime/this-firefox`, click *Load Temporary Add-on…*
and choose the unsigned `.xpi` or `src/manifest.json`. Temporary add-ons are removed when Firefox restarts.

Requires Firefox 140 or newer.

## Usage

1. Click the toolbar icon to open the settings page.
2. Create snippets with a **name** (e.g. *User Story*) and a **shortcut** (e.g. `;story`).
3. Under **Websites**, allow the sites where you want to use `;` (e.g. `jira.example.com`, or `*.example.com`
   for all subdomains). Firefox asks you to confirm each one. Remove a site there or in *about:addons* → Snipsel → *Permissions*.
4. In a text field on an allowed site type `;` and pick a snippet, or right-click any text field and choose one.

Three starter snippets are included: User Story, Backlog Grooming and Feature Planning.
Replace them with your own.

> **Tip for Jira:** in the *Text* editor mode, wiki markup such as `h3.` or `*bold*` in your snippets is
> rendered by Jira. In the *Visual* mode the text is inserted as-is with line breaks.

### Export format

```json
{
  "format": "snipsel",
  "version": 1,
  "templates": [
    { "name": "User Story", "trigger": ";story", "text": "As a …\nI want …\nso that …" }
  ]
}
```

On import you can replace all snippets or merge (snippets with the same shortcut are overwritten).

## Development

No tooling required. The extension lives in [`src/`](src):

| File | Purpose |
|---|---|
| `manifest.json` | Manifest V3, permissions: `storage`, `menus` |
| `content.js` | Autocomplete list and insertion into text fields |
| `background.js` | Context menu |
| `i18n.js`, `_locales/` | English and German texts |
| `options/` | Settings page |
| `defaults.js` | Starter snippets |

Load `src/manifest.json` via `about:debugging` and reload after changes.
To package: `cd src && zip -r ../snipsel.xpi .`


### Releases

Releases are automatic and you don't need to touch the version. After a pull request that changes
something under `src/` is merged to `main`, GitHub Actions raises `version` in `src/manifest.json`, commits
that to `main`, builds the `.xpi` and publishes the release `v<version>`. If the repository secrets
`AMO_JWT_ISSUER` and `AMO_JWT_SECRET` ([AMO API keys](https://addons.mozilla.org/developers/addon/api/key/)) are set,
it also adds a Mozilla-signed `snipsel-<version>-signed.xpi` (unlisted channel) and registers it in `updates.json`,
so installed copies update automatically.

Pull request labels choose the version step:

| Label | Effect |
|---|---|
| *(none)* | patch: `1.5.0` → `1.5.1` |
| `minor` | `1.5.0` → `1.6.0` |
| `major` | `1.5.0` → `2.0.0` |
| `no-release` | no version bump, no release |

Pull requests that only touch docs, the README or workflows produce no release. If you bump the version
in the pull request yourself, that version is used as-is. A missed release can be run by hand under
*Actions → Release → Run workflow* (optionally with a bump).
Every pull request is checked (syntax, JSON, translations) and gets the built `.xpi` as an artifact.

Issues and pull requests are welcome.

## License

[MIT](LICENSE)
