const DEFAULTS = {
  baseDir: "ChatGPTSnippets",
  useChatSubfolders: true,
};

async function load() {
  const { settings } = await chrome.storage.local.get("settings");
  const cfg = { ...DEFAULTS, ...(settings || {}) };
  document.getElementById("baseDir").value = cfg.baseDir;
  document.getElementById("useChatSubfolders").checked = !!cfg.useChatSubfolders;
}

async function save() {
  const baseDir = document.getElementById("baseDir").value.trim() || DEFAULTS.baseDir;
  const useChatSubfolders = document.getElementById("useChatSubfolders").checked;
  await chrome.storage.local.set({ settings: { baseDir, useChatSubfolders } });
  const s = document.getElementById("status");
  s.textContent = "Saved.";
  setTimeout(() => (s.textContent = ""), 1200);
}

document.getElementById("saveBtn").addEventListener("click", save);
document.addEventListener("DOMContentLoaded", load);
