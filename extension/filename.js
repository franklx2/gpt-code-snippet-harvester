// filename.js — no globals leaked; everything lives under self.CSH.FilenameHeuristics
(() => {
  const CSH = (self.CSH = self.CSH || {});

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
    const lines = (content || "").split(/\r?\n/);
    const hintLine = lines.find((l) => /file(name)?:\s*[^/\s][^\s]*/i.test(l));
    if (hintLine) {
      const m = hintLine.match(/file(name)?:\s*([^/\s][^\s]*)/i);
      if (m && m[2]) return sanitizeFilename(m[2]);
    }
    if (
      /class\s+([A-Za-z0-9_]+)/.test(content) &&
      ["js", "javascript", "ts", "typescript", "jsx", "tsx", "java", "cs", "csharp", "cpp"].includes(
        (lang || "").toLowerCase()
      )
    ) {
      const name = content.match(/class\s+([A-Za-z0-9_]+)/)[1];
      return sanitizeFilename(`${name}${extForLanguage(lang)}`);
    }
    if (/^\s*\{[\s\S]*"name"\s*:\s*".*"/m.test(content) && /"version"\s*:\s*"/.test(content)) {
      return "package.json";
    }
    if (/^FROM\s+/m.test(content) || /^#\s*syntax\s*=\s*/m.test(content)) {
      return "Dockerfile";
    }
    const base = `snippet_${Date.now()}`;
    return sanitizeFilename(base + extForLanguage(lang));
  }

  function sanitizeFilename(name) {
    return String(name).replace(/[^a-zA-Z0-9._-]/g, "_");
  }

  function hashText(str) {
    let h = 0;
    const s = String(str || "");
    for (let i = 0; i < s.length; i++) {
      h = (h << 5) - h + s.charCodeAt(i);
      h |= 0;
    }
    return (h >>> 0).toString(16);
  }

  CSH.FilenameHeuristics = { extForLanguage, guessNameFromContent, sanitizeFilename, hashText };
})();
