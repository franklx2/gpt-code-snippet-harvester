# Chat Snippet Harvester (Local-first, MV3)

A tiny Chrome extension that adds a **Save ⤵** button to code blocks on ChatGPT and writes them to a folder on disk.


It also keeps an `index.json` per chat with basic metadata.

## Why
Long chats get heavy and snippets vanish in the scroll. This keeps code in tidy, per-chat folders—no cloud, no telemetry.

## Features (MVP)
- Detects `<pre><code>` blocks on `chat.openai.com`
- Guesses filename from language/contents (e.g., `class Foo` → `Foo.ts`)
- One-click save to your Downloads directory
- Maintains `index.json` per chat (names, sizes, timestamps, hashes)

## Install (Developer Mode)
1. Clone/copy this repo.
2. Open **Chrome** → `chrome://extensions`
3. Toggle **Developer mode** (top-right).
4. Click **Load unpacked** and select the `extension/` folder.
5. Open a ChatGPT thread with code → click **Save ⤵** on any block.

> Files will appear under your default **Downloads** folder.

## Privacy
- **Local-only**. No network requests. No tracking.  
- Runs only on `https://chat.openai.com/*` (see `host_permissions` in `manifest.json`).

## Troubleshooting
- **No button appears** → ensure the extension is **Enabled**, refresh the tab, and check the Console for errors.
- **Every save asks for a location** → disable Chrome’s “Ask where to save each file” if you want silent saves.
- **Wrong folder** → Chrome always saves relative to your default Downloads directory.

## Roadmap (nice-to-haves)
- “Save all snippets on page” toolbar
- Pre-save rename dialog
- Smarter filename rules (`Dockerfile`, `package.json`, `.env`)
- Zip export for entire chat
- Firefox port (WebExtension)
- Optional cloud sync (opt-in plugin, separate repo)

## License
MIT — see `LICENSE`.
