// Background service worker (MV3)
const DEFAULTS = { baseDir: "ChatGPTSnippets", useChatSubfolders: true };

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || msg.type !== "SAVE_SNIPPET") return;

  (async () => {
    try {
      const { settings = {} } = await chrome.storage.local.get("settings");
      const cfg = { ...DEFAULTS, ...settings };

      const { chatId, filename, content, language, blockId, hash } = msg;

      const safeChat = sanitize(chatId || "unknown-chat");
      const safeName = sanitize(filename || `snippet_${Date.now()}`);

      // Build base path under Downloads
      const base = sanitize(cfg.baseDir || DEFAULTS.baseDir);
      const sub = cfg.useChatSubfolders ? `/${safeChat}` : "";
      const dir = `${base}${sub}`;

      const filePath = `${dir}/${safeName}`;

      // 1) Save file
      await downloadText(content, filePath);

      // 2) Update index in storage
      const key = `index:${dir}`; // tie index to the actual dir (base + maybe chat)
      const store = await chrome.storage.local.get(key);
      const index = store[key] || { dir, chatId: safeChat, updatedAt: 0, items: [] };

      const existing = index.items.find((it) => it.name === safeName);
      if (existing) {
        existing.language = language ?? existing.language ?? null;
        existing.blockId = blockId ?? existing.blockId ?? null;
        existing.hash = hash ?? existing.hash ?? null;
        existing.bytes = content.length;
        existing.updatedAt = Date.now();
      } else {
        index.items.push({
          name: safeName,
          language: language ?? null,
          blockId: blockId ?? null,
          hash: hash ?? null,
          bytes: content.length,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        });
      }
      index.updatedAt = Date.now();
      await chrome.storage.local.set({ [key]: index });

      // 3) Mirror index.json alongside files
      const indexPath = `${dir}/index.json`;
      await downloadText(JSON.stringify(index, null, 2), indexPath);

      sendResponse({ ok: true });
    } catch (err) {
      console.error("SAVE_SNIPPET failed:", err);
      sendResponse({ ok: false, error: String(err) });
    }
  })();

  return true;
});

function sanitize(name) {
  return String(name).replace(/[^a-zA-Z0-9._-]/g, "_");
}

function downloadText(text, filename) {
  const url = `data:text/plain;charset=utf-8,${encodeURIComponent(text)}`;
  return new Promise((resolve, reject) => {
    chrome.downloads.download(
      { url, filename, conflictAction: "overwrite", saveAs: false },
      (id) => {
        if (chrome.runtime.lastError) return reject(chrome.runtime.lastError);
        resolve(id);
      }
    );
  });
}
