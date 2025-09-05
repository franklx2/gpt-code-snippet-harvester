// content.js — resilient injector + no global name collisions
// content.js — pull helpers via namespaced object (no collisions)
// content.js — pull helpers via namespaced object (no collisions)
const FH = (self.CSH && self.CSH.FilenameHeuristics) || {};
const {
  extForLanguage: getExt,
  guessNameFromContent: guessName,
  sanitizeFilename: sanitize,
  hashText: hashFn,
} = FH;

console.info("[CSH] content script loaded on", location.href);

const seen = new WeakSet();

// ----------------- helpers -----------------

function getChatId() {
  const m = location.pathname.match(/\/c\/([a-z0-9-]+)/i);
  if (m) return m[1];
  return `chat_${new Date().toISOString().slice(0, 10)}`;
}

function languageFromCodeEl(codeEl) {
  const cls = String(codeEl.className || "");
  const m = cls.match(/language-([a-z0-9+#]+)/i);
  if (m) return m[1].replace("c#", "csharp");
  const langAttr = codeEl.getAttribute?.("data-language");
  return langAttr || null;
}

function notify(msg) {
  const div = document.createElement("div");
  div.textContent = msg;
  Object.assign(div.style, {
    position: "fixed",
    bottom: "12px",
    right: "12px",
    background: "rgba(0,0,0,0.85)",
    color: "#fff",
    padding: "8px 10px",
    borderRadius: "6px",
    font: "12px/1.2 system-ui, sans-serif",
    zIndex: 2147483647,
    boxShadow: "0 2px 8px rgba(0,0,0,0.3)",
  });
  document.body.appendChild(div);
  setTimeout(() => div.remove(), 1800);
}

function getBlockId(codeEl) {
  const parts = [];
  let el = codeEl;
  while (el && el !== document.body) {
    const parent = el.parentNode;
    const idx = parent ? Array.from(parent.children).indexOf(el) : 0;
    parts.push(`${el.tagName?.toLowerCase?.() || "node"}:${idx}`);
    el = el.parentElement;
  }
  return parts.reverse().join("/");
}

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

function findCopyButton(container) {
  let btn = container.querySelector('button[aria-label*="Copy" i]');
  if (btn) return btn;
  for (const b of container.querySelectorAll("button")) {
    const t = (b.innerText || b.textContent || "").trim().toLowerCase();
    if (t.includes("copy")) return b;
  }
  return null;
}

async function getContentPreferClipboard(codeEl) {
  const container = codeEl.closest('div.overflow-y-auto, pre, div');
  if (container && navigator.clipboard?.readText) {
    const copyBtn = findCopyButton(container);
    if (copyBtn) {
      try {
        copyBtn.click();
        await sleep(80);
        const clip = await navigator.clipboard.readText();
        if (clip && clip.trim()) return clip.replace(/\r\n/g, "\n");
      } catch {}
    }
  }
  return (codeEl.textContent || "")
    .replace(/\u00A0/g, " ")
    .replace(/\r\n/g, "\n");
}

// Return a de-duplicated list of <code> nodes that look like code blocks
function getCodeBlocks(root = document) {
  const sets = [
    root.querySelectorAll("pre code"),
    root.querySelectorAll('div[data-start][data-end] code'),
    root.querySelectorAll('code[class*="language-"]'),
  ];
  const out = [];
  const seenEl = new Set();
  sets.forEach(list => {
    list.forEach(el => {
      if (!seenEl.has(el)) {
        seenEl.add(el);
        out.push(el);
      }
    });
  });
  return out;
}

// Prefer the scroll area around the code so our absolute button isn’t hidden
function findAnchorContainer(codeEl) {
  return (
    codeEl.closest("div.overflow-y-auto") ||
    codeEl.closest("pre") ||
    codeEl.parentElement
  );
}

// ----------------- main -----------------

function injectButtons(root = document) {
  const blocks = getCodeBlocks(root);
  console.debug(`[CSH] scanning… found ${blocks.length} code blocks`);

  blocks.forEach((code) => {
    if (seen.has(code)) return;
    seen.add(code);

    const anchor = findAnchorContainer(code);
    if (!anchor) return;

    if (anchor.querySelector(".csh-save-btn")) return;

    anchor.classList.add("csh-container");

    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = "Save ⤵";
    btn.className = "csh-save-btn";
    btn.title = "Save this code block to Downloads/ChatGPTSnippets";
    btn.addEventListener("click", () => saveBlock(code));

    anchor.appendChild(btn);
  });
}

async function saveBlock(codeEl) {
  const chatId = getChatId();
  const language = languageFromCodeEl(codeEl);
  const content = await getContentPreferClipboard(codeEl);

  const hash = (typeof hashFn === "function")
    ? hashFn(content)
    : String(content.length);

  let filename = (typeof guessName === "function")
    ? guessName(content, language)
    : `snippet_${Date.now()}${typeof getExt === "function" ? getExt(language) : ".txt"}`;

  if (!/\.[A-Za-z0-9]+$/.test(filename) && typeof getExt === "function") {
    filename = (typeof sanitize === "function")
      ? sanitize(filename + getExt(language))
      : (filename + getExt(language));
  } else {
    filename = (typeof sanitize === "function")
      ? sanitize(filename)
      : filename;
  }

  const blockId = getBlockId(codeEl);

  chrome.runtime.sendMessage(
    { type: "SAVE_SNIPPET", chatId, filename, content, language, blockId, hash },
    (resp) => {
      if (chrome.runtime.lastError) {
        notify(`Save failed: ${chrome.runtime.lastError.message}`);
        return;
      }
      if (!resp || !resp.ok) {
        notify(`Save failed: ${resp && resp.error ? resp.error : "unknown error"}`);
        return;
      }
      notify(`Saved: ${filename}`);
    }
  );
}

// Observe dynamic streaming/virtualized loads
const mo = new MutationObserver(() => injectButtons(document));
mo.observe(document.documentElement, { subtree: true, childList: true });

// Initial pass
injectButtons(document);

// Manual console helper
window.cshDebug = () => {
  const n = getCodeBlocks(document).length;
  console.log(`[CSH] debug: ${n} code blocks on page`);
  return n;
};
