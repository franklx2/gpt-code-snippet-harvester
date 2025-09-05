// content.js
// Injects a "Save ⤵" button on every <pre><code> block in ChatGPT threads.
// On click, sends the snippet to the background worker to be written under:
//   Downloads/ChatGPTSnippets/<chatId>/<filename>

const {
  extForLanguage,
  guessNameFromContent,
  sanitizeFilename,
  hashText,
} = (self && self.FilenameHeuristics) || {};

// Guard if filename.js didn't load for some reason
if (!guessNameFromContent) {
  console.warn(
    "[Chat Snippet Harvester] filename.js not loaded; filenames will be generic."
  );
}

const seen = new WeakSet();

function getChatId() {
  // Typical: https://chat.openai.com/c/<uuid>
  const m = location.pathname.match(/\/c\/([a-z0-9-]+)/i);
  if (m) return m[1];
  // Fallback to date slug
  return `chat_${new Date().toISOString().slice(0, 10)}`;
}

function languageFromCodeEl(codeEl) {
  // e.g. class="language-javascript" or "hljs language-ts"
  const cls = String(codeEl.className || "");
  const m = cls.match(/language-([a-z0-9+#]+)/i);
  if (m) {
    return m[1].replace("c#", "csharp");
  }
  // Last resort: try to sniff from fence info embedded as data attributes (varies)
  if (codeEl.getAttribute) {
    const lang = codeEl.getAttribute("data-language");
    if (lang) return lang;
  }
  return null;
}

function injectButtons(root = document) {
  const blocks = root.querySelectorAll("pre code");
  blocks.forEach((code) => {
    if (seen.has(code)) return;
    seen.add(code);

    const pre = code.closest("pre");
    if (!pre) return;

    // Avoid double buttons if site already has toolbar in this pre
    if (pre.querySelector(".csh-save-btn")) return;

    pre.classList.add("csh-container");

    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = "Save ⤵";
    btn.className = "csh-save-btn";
    btn.title = "Save this code block to Downloads/ChatGPTSnippets";
    btn.addEventListener("click", () => saveBlock(code));

    // Prefer top-right inside the <pre>
    pre.appendChild(btn);
  });
}

async function saveBlock(codeEl) {
  const chatId = getChatId();
  const language = languageFromCodeEl(codeEl);
  const content = codeEl.textContent || "";
  const hash = hashText ? hashText(content) : String(content.length);

  // Filename heuristics
  let filename = guessNameFromContent
    ? guessNameFromContent(content, language)
    : `snippet_${Date.now()}${extForLanguage ? extForLanguage(language) : ".txt"}`;

  // In case heuristics returned only a basename without extension
  if (!/\.[A-Za-z0-9]+$/.test(filename) && extForLanguage) {
    filename = sanitizeFilename(filename + extForLanguage(language));
  } else {
    filename = sanitizeFilename(filename);
  }

  const blockId = getBlockId(codeEl);

  chrome.runtime.sendMessage(
    {
      type: "SAVE_SNIPPET",
      chatId,
      filename,
      content,
      language,
      blockId,
      hash,
    },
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

function getBlockId(codeEl) {
  // Build a simple DOM path for reference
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

// Observe dynamic streaming/virtualized loads
const mo = new MutationObserver(() => injectButtons(document));
mo.observe(document.documentElement, { subtree: true, childList: true });

// Initial pass
injectButtons(document);
