// pathlib.Path.glob for the patterns an include/exclude list holds, returning
// the matching FILES (the engine filters every glob result with is_file()).
//
// What it reproduces, because the share's file set depends on it:
//   - "*", "?" and "[seq]" match within one path segment, and DO match
//     dotfiles (unlike the glob module).
//   - "**" as a whole segment matches zero or more directories. It does not
//     follow symlinks to directories. As the last segment it matches every
//     file below (Python 3.13+ behavior).
//   - Literal segments are joined and stat-ed, so they pass through symlinks.
//   - A pattern ending in a separator matches directories only, so no files.
//   - "." segments and empty segments are dropped, as PurePath parsing does.
//   - Case sensitive, except on Windows.
//
// Where it is stricter than Python: a ".." segment raises, because a share
// must never read outside the vault; Python walked there and then crashed on
// relative_to only if something matched.

import fs from "node:fs";
import path from "node:path";

export class GlobError extends Error {}

const WILDCARD = /[*?[]/;

function fnmatchSource(pat) {
  let res = "";
  let i = 0;
  const chars = Array.from(pat);
  const m = chars.length;
  while (i < m) {
    const c = chars[i++];
    if (c === "*") {
      // collapse runs of * like fnmatch does
      while (i < m && chars[i] === "*") i++;
      res += "[\\s\\S]*";
    } else if (c === "?") {
      res += "[\\s\\S]";
    } else if (c === "[") {
      let j = i;
      if (j < m && chars[j] === "!") j++;
      if (j < m && chars[j] === "]") j++;
      while (j < m && chars[j] !== "]") j++;
      if (j >= m) {
        res += "\\[";
      } else {
        let stuff = chars.slice(i, j).join("");
        i = j + 1;
        let neg = false;
        if (stuff[0] === "!") {
          neg = true;
          stuff = stuff.slice(1);
        }
        stuff = Array.from(stuff)
          .map((ch, idx) => {
            if (ch === "\\" || ch === "[" || ch === "]") return "\\" + ch;
            if (ch === "^" && idx === 0) return "\\^";
            return ch;
          })
          .join("");
        res += `[${neg ? "^" : ""}${stuff}]`;
      }
    } else {
      res += c.replace(/[\\^$.*+?()[\]{}|/]/g, "\\$&");
    }
  }
  return res;
}

function segmentMatcher(pat, ci) {
  let re;
  try {
    re = new RegExp(`^(?:${fnmatchSource(pat)})$`, ci ? "isu" : "su");
  } catch (e) {
    throw new GlobError(`cannot read glob segment ${JSON.stringify(pat)}: ${e.message}`);
  }
  return (name) => re.test(name);
}

function isDir(p) {
  try {
    return fs.statSync(p).isDirectory();
  } catch {
    return false;
  }
}
function isFile(p) {
  try {
    return fs.statSync(p).isFile();
  } catch {
    return false;
  }
}
function listDir(dir) {
  try {
    return fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return []; // an unreadable directory is skipped, as pathlib skips it
  }
}

/** `dir` and every directory below it, never through a symlink. */
function descend(dir, out = [dir]) {
  for (const e of listDir(dir)) {
    if (e.isDirectory()) {
      const child = path.join(dir, e.name);
      out.push(child);
      descend(child, out);
    }
  }
  return out;
}

function allFilesBelow(dir, out = []) {
  for (const e of listDir(dir)) {
    const child = path.join(dir, e.name);
    if (e.isDirectory()) allFilesBelow(child, out);
    else if (isFile(child)) out.push(child);
  }
  return out;
}

/** Absolute paths of the files `pattern` matches under `root`. */
export function globFiles(root, pattern, { caseInsensitive = process.platform === "win32" } = {}) {
  if (typeof pattern !== "string") {
    throw new GlobError(`glob pattern must be a string, got ${typeof pattern}`);
  }
  if (pattern === "") throw new GlobError("Unacceptable pattern: ''");
  const sep = caseInsensitive ? /[\\/]/ : /\//;
  const raw = pattern.split(sep);
  if (raw[0] === "" && raw.length > 1) throw new GlobError("Non-relative patterns are unsupported");
  if (/^[A-Za-z]:/.test(pattern) && caseInsensitive) {
    throw new GlobError("Non-relative patterns are unsupported");
  }
  const trailingSlash = raw.length > 1 && raw[raw.length - 1] === "";
  const segs = raw.filter((s) => s !== "" && s !== ".");
  if (segs.length === 0) throw new GlobError(`Unacceptable pattern: ${JSON.stringify(pattern)}`);
  if (segs.includes("..")) {
    throw new GlobError(
      `glob pattern ${JSON.stringify(pattern)} contains "..": a share never reads outside its vault`,
    );
  }
  if (trailingSlash) return []; // directories only; the engine wants files

  const matchers = segs.map((s) =>
    s === "**" ? null : WILDCARD.test(s) ? segmentMatcher(s, caseInsensitive) : s,
  );
  const found = new Set();

  function select(dir, i) {
    const seg = segs[i];
    const last = i === segs.length - 1;
    if (seg === "**") {
      if (last) {
        for (const f of allFilesBelow(dir)) found.add(f);
        return;
      }
      for (const d of descend(dir)) select(d, i + 1);
      return;
    }
    const m = matchers[i];
    if (typeof m === "string") {
      const child = path.join(dir, m);
      if (last) {
        if (isFile(child)) found.add(child);
      } else if (isDir(child)) select(child, i + 1);
      return;
    }
    for (const e of listDir(dir)) {
      if (!m(e.name)) continue;
      const child = path.join(dir, e.name);
      if (last) {
        if (isFile(child)) found.add(child);
      } else if (isDir(child)) select(child, i + 1);
    }
  }

  select(root, 0);
  return [...found];
}
