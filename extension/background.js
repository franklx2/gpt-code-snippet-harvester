// Background service worker (MV3)
// Listens for SAVE_SNIPPET messages from content.js,
// writes files into Downloads/ChatGPTSnippets/<chatId>/<filename>,
// and maintains an index.json per chat in chrome.storage.local (and on disk).

const ROOT_DIR = "ChatGPTSnippets";

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || msg.type !== "SAVE_SNIPPET") return;

  (async () => {
    try {
      const { chatId, filename, content, language, blockId, hash } = msg;

      const safeChat = sanitize(chatId || "unknown-chat");
      const safeName = sanitize(filename || `snippet_${Date.now()}`);
      const filePath = `${ROOT_DIR}/${safeChat}/${safeName}`;

      // 1) Save the snippet file
      await downloadText(content, filePath);

      // 2) Update in-memory index (per chat)
      const key = `index:${safeChat}`;
      const store = await chrome.storage.local.get(key);
      const index = store[key] || { chatId: safeChat, updatedAt: 0, items: [] };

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

      // 3) Mirror index.json next to files for easy browsing
      const indexPath = `${ROOT_DIR}/${safeChat}/index.json`;
      await downloadText(JSON.stringify(index, null, 2), indexPath);

      sendResponse({ ok: true });
    } catch (err) {
      console.error("SAVE_SNIPPET failed:", err);
      sendResponse({ ok: false, error: String(err) });
    }
  })();

  // Keep the message channel open for the async work above
  return true;
});

function sanitize(name) {
  return String(name).replace(/[^a-zA-Z0-9._-]/g, "_");
}

function downloadText(text, filename) {
  const url = `data:text/plain;charset=utf-8,${encodeURIComponent(text)}`;
  return new Promise((resolve, reject) => {
    chrome.downloads.download(
      {
        url,
        filename, // relative to default Downloads directory
        conflictAction: "overwrite",
        saveAs: false,
      },
      (id) => {
        if (chrome.runtime.lastError) return reject(chrome.runtime.lastError);
        resolve(id);
      }
    );
  });
}
