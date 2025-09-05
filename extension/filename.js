// filename.js
// Heuristics for language → extension + filename guessing from snippet content.
// Exposes a tiny API on the content-script global: self.FilenameHeuristics

const LANG_EXT = {
  javascript: ".js",
  js: ".js",
  typescript: ".ts",
  ts: ".ts",
  jsx: ".jsx",
  tsx: ".tsx",
  json: ".json",
  html: ".html",
  css: ".css",
  scss: ".scss",
  python: ".py",
  py: ".py",
  java: ".java",
  csharp: ".cs",
  cs: ".cs",
  cpp: ".cpp",
  c: ".c",
  go: ".go",
  rust: ".rs",
  php: ".php",
  ruby: ".rb",
  sql: ".sql",
  yaml: ".yml",
  yml: ".yml",
  md: ".md",
  markdown: ".md",
  bash: ".sh",
  sh: ".sh",
  powershell: ".ps1",
  ps1: ".ps1",
};

function extForLanguage(lang) {
  if (!lang) return ".txt";
  const key = String(lang).toLowerCase();
  return LANG_EXT[key] || `.${key}`;
}

function guessNameFromContent(content, lang) {
  // 1) Look for explicit filename hints inside the snippet:
  //    Examples:
  //      // file: foo.ts
  //      # filename: app.py
  //      <!-- file: index.html -->
  const lines = (content || "").split(/\r?\n/);
  const hintLine = lines.find((l) => /file(name)?:\s*[^/\s][^\s]*/i.test(l));
  if (hintLine) {
    const m = hintLine.match(/file(name)?:\s*([^/\s][^\s]*)/i);
    if (m && m[2]) {
      return sanitizeFilename(m[2]);
    }
  }

  // 2) Language-specific quick guesses (class/module names etc.)
  if (
    /class\s+([A-Za-z0-9_]+)/.test(content) &&
    ["js", "javascript", "ts", "typescript", "jsx", "tsx", "java", "cs", "csharp", "cpp"].includes(
      (lang || "").toLowerCase()
    )
  ) {
    const name = content.match(/class\s+([A-Za-z0-9_]+)/)[1];
    return sanitizeFilename(`${name}${extForLanguage(lang)}`);
  }

  // 3) Common well-known filenames (very light heuristics)
  if (/^\s*\{[\s\S]*"name"\s*:\s*".*"/m.test(content) && /"version"\s*:\s*"/.test(content)) {
    // Looks like package.json
    return "package.json";
  }
  if (/^FROM\s+/m.test(content) || /^#\s*syntax\s*=\s*/m.test(content)) {
    // Dockerfile-ish
    return "Dockerfile";
  }

  // 4) Fallback
  const base = `snippet_${Date.now()}`;
  return sanitizeFilename(base + extForLanguage(lang));
}

function sanitizeFilename(name) {
  return String(name).replace(/[^a-zA-Z0-9._-]/g, "_");
}

function hashText(str) {
  // Lightweight non-crypto hash (good enough for de-dupe hints)
  let h = 0,
    i,
    chr;
  const s = String(str || "");
  for (i = 0; i < s.length; i++) {
    chr = s.charCodeAt(i);
    h = (h << 5) - h + chr;
    h |= 0;
  }
  return (h >>> 0).toString(16);
}

// Expose to content.js (loaded after this file)
self.FilenameHeuristics = {
  extForLanguage,
  guessNameFromContent,
  sanitizeFilename,
  hashText,
};
