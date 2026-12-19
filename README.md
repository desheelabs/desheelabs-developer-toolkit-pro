# DesheeLabs Developer Toolkit Pro

A free, open-source, offline developer toolkit for Obsidian. Keep developer notes and reusable code snippets in your vault and perform everyday transformations without sending the content to a remote service.

## Features

- Seven editable Markdown starters: daily developer notes, bug reports, project checklists, API reference notes, code reviews, architecture decisions, and project READMEs.
- A local code snippet library with search, edit, deletion, copying, and insertion as Markdown code fences. Save up to 200 snippets.
- JSON validation, formatting with two or four spaces, and minification.
- UTF-8 Base64 encoding and decoding.
- Random UUID v4 generation and direct insertion.
- Password generation with configurable length and character groups, using Web Crypto random values.
- Clipboard and Markdown editor integration on request.

## Getting started

1. Install the plugin using the Community plugins interface once it is approved, or follow the local testing instructions below.
2. Open a Markdown note in editing mode and click the code icon on the ribbon. Alternatively, open the command palette and search for **Open developer toolkit**.
3. Choose Notes & checklists, Snippets, JSON, Base64 & UUID, or Password.
4. Generate a result. Copy it or use the insert button to replace the current selection (or insert at the cursor).
5. Review any generated output before saving it to a note.

The JSON formatter follows ordinary JavaScript JSON parsing, which may change very large integers and duplicate object keys. Base64 is an encoding, not encryption. The password tool does not save generated credentials, and copies them only when you request it.

## Local installation for testing

1. Use an existing test vault.
2. Close Obsidian. In the vault's configuration folder, create `.obsidian/plugins/desheelabs-developer-toolkit-pro`.
3. Copy `main.js`, `manifest.json`, and `styles.css` into that folder.
4. Open Obsidian, enable community plugins, then enable DesheeLabs Developer Toolkit Pro.
5. Test all five toolkit sections, selection insertion, snippet saving across restarts, and switching between light/dark modes. Test mobile separately if you intend to use it there.

The declared minimum app version is 1.7.7. The implementation uses standard Web APIs and Obsidian's public APIs without Node-only runtime modules. Actual desktop and mobile application testing is required before claiming verified compatibility.

## Development

Node.js 18+ is required only to build and test the project. There are no npm dependencies.

```sh
npm run build
npm test
```

Source code lives in `src/core.js` and `src/plugin.js`. The build produces the readable single-file runtime `main.js`. The `test` folder contains utility and mocked-plugin tests. The runtime does not include the test files or build script.

## Privacy and storage

- No network requests, telemetry, advertising, subscriptions, or accounts.
- Only code snippets that you explicitly save are stored in the plugin's local data file, managed by Obsidian. Normal Obsidian vault synchronization or backup settings may include this data.
- The plugin accesses the active Markdown note only to insert or format text on request.
- Generated passwords and utility outputs are not saved to plugin storage. Clipboard contents may remain available system-wide after copying.
- Do not save API keys, passwords, or personal information in the snippet library unless you understand your vault's storage and sync configuration.

## License

MIT; see [LICENSE](LICENSE). Copyright (c) 2026 Raviranjan Kumar (DesheeLabs).
