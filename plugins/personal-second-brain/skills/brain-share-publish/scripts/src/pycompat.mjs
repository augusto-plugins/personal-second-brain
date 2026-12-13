// Small helpers that reproduce the Python behaviors the engine's output
// depends on: string ordering, str.strip, truthiness, universal-newline text
// reads, strict UTF-8 decoding, and json.dumps formatting. Everything here is
// pure or does one explicit file read, so the privacy-critical modules can be
// read without wondering what the runtime does underneath.

import fs from "node:fs";

/** Compare two strings by Unicode code point, as Python's sort does.
 *  JS compares UTF-16 code units, which orders astral characters before
 *  U+E000..U+FFFF; this fixes that. */
export function cmpStr(a, b) {
  if (a === b) return 0;
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) {
    let x = a.charCodeAt(i);
    let y = b.charCodeAt(i);
    if (x !== y) {
      x = x >= 0xd800 && x <= 0xdfff ? x + 0x2000 : x >= 0xe000 ? x - 0x800 : x;
      y = y >= 0xd800 && y <= 0xdfff ? y + 0x2000 : y >= 0xe000 ? y - 0x800 : y;
      return x < y ? -1 : 1;
    }
  }
  return a.length < b.length ? -1 : a.length > b.length ? 1 : 0;
}

/** Compare two relative paths segment by segment, as Python's PurePath
 *  ordering does ("a/b" sorts before "a-b/c" even though "-" < "/"). */
export function cmpPath(a, b) {
  const pa = a.split("/");
  const pb = b.split("/");
  const n = Math.min(pa.length, pb.length);
  for (let i = 0; i < n; i++) {
    const c = cmpStr(pa[i], pb[i]);
    if (c !== 0) return c;
  }
  return pa.length - pb.length;
}

export const sortedStrings = (arr) => [...arr].sort(cmpStr);

// Python's str.isspace() characters, which is what str.strip() removes.
const PY_SPACE =
  "\\t\\n\\v\\f\\r\\x1c-\\x1f \\x85\\xa0\\u1680\\u2000-\\u200a\\u2028\\u2029\\u202f\\u205f\\u3000";
const STRIP_RE = new RegExp(`^[${PY_SPACE}]+|[${PY_SPACE}]+$`, "g");
export const pyStrip = (s) => s.replace(STRIP_RE, "");

/** Python truthiness. */
export function pyTruthy(v) {
  if (v === null || v === undefined || v === false || v === 0 || v === "") return false;
  if (Array.isArray(v)) return v.length > 0;
  if (v instanceof Map || v instanceof Set) return v.size > 0;
  if (typeof v === "object" && Object.getPrototypeOf(v) === Object.prototype) {
    return Object.keys(v).length > 0;
  }
  return true;
}

export const hasKey = (obj, key) =>
  obj !== null && typeof obj === "object" && Object.prototype.hasOwnProperty.call(obj, key);

/** dict.get(key, default): the default applies only when the key is absent.
 *  A key present with a null value returns null, as Python does. */
export function pyGet(obj, key, dflt = null) {
  if (obj === null || typeof obj !== "object") {
    throw new TypeError(`'${obj === null ? "NoneType" : typeof obj}' object has no attribute 'get'`);
  }
  return hasKey(obj, key) ? obj[key] : dflt;
}

/** list(x): strings become characters, mappings become their keys, anything
 *  that is not iterable raises, as it does in Python. */
export function pyList(x) {
  if (Array.isArray(x)) return [...x];
  if (typeof x === "string") return Array.from(x);
  if (x instanceof Set) return [...x];
  if (x !== null && typeof x === "object" && Object.getPrototypeOf(x) === Object.prototype) {
    return Object.keys(x);
  }
  throw new TypeError(`'${x === null ? "NoneType" : typeof x}' object is not iterable`);
}

/** sorted(set(seq)) over strings. Mixed types raise, as Python does. */
export function dedupeSorted(seq) {
  const items = pyList(seq);
  for (const it of items) {
    if (typeof it !== "string") {
      throw new TypeError("'<' not supported between instances of non-string items");
    }
  }
  return sortedStrings(new Set(items));
}

/** Text read in Python's text mode with encoding="utf-8": strict decode (a
 *  bad byte raises instead of becoming U+FFFD), the BOM kept, and \r\n and
 *  lone \r read as \n. */
export function readTextUniversal(file) {
  return decodeUtf8Strict(fs.readFileSync(file)).replace(/\r\n?/g, "\n");
}

const STRICT = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
export class UnicodeDecodeError extends Error {}
export function decodeUtf8Strict(buf) {
  try {
    return STRICT.decode(buf);
  } catch {
    throw new UnicodeDecodeError("invalid UTF-8");
  }
}

/** Like readTextUniversal, but null for a file that is not valid UTF-8. */
export function tryReadTextUniversal(file) {
  const buf = fs.readFileSync(file);
  try {
    return STRICT.decode(buf).replace(/\r\n?/g, "\n");
  } catch {
    return null;
  }
}

export function writeUtf8(file, text) {
  fs.writeFileSync(file, Buffer.from(text, "utf8"));
}

// ---- json.dumps ----------------------------------------------------------

function jsonString(s, ensureAscii) {
  let out = '"';
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    const ch = s[i];
    if (ch === '"') out += '\\"';
    else if (ch === "\\") out += "\\\\";
    else if (ch === "\n") out += "\\n";
    else if (ch === "\r") out += "\\r";
    else if (ch === "\t") out += "\\t";
    else if (ch === "\b") out += "\\b";
    else if (ch === "\f") out += "\\f";
    else if (c < 0x20 || (ensureAscii && c > 0x7e)) {
      out += "\\u" + c.toString(16).padStart(4, "0");
    } else out += ch;
  }
  return out + '"';
}

function jsonNumber(n) {
  if (Number.isNaN(n)) return "NaN";
  if (n === Infinity) return "Infinity";
  if (n === -Infinity) return "-Infinity";
  return String(n);
}

/** json.dumps with Python's separators, key sorting and ensure_ascii. */
export function pyDumps(value, { indent = null, sortKeys = false, ensureAscii = true } = {}) {
  const item = indent === null ? ", " : ",";
  const colon = ": ";
  function enc(v, level) {
    if (v === null || v === undefined) return "null";
    if (v === true) return "true";
    if (v === false) return "false";
    if (typeof v === "number") return jsonNumber(v);
    if (typeof v === "string") return jsonString(v, ensureAscii);
    if (Array.isArray(v)) {
      if (v.length === 0) return "[]";
      if (indent === null) return "[" + v.map((x) => enc(x, level + 1)).join(item) + "]";
      const pad = "\n" + " ".repeat(indent * (level + 1));
      return (
        "[" + pad + v.map((x) => enc(x, level + 1)).join(item + pad) + "\n" + " ".repeat(indent * level) + "]"
      );
    }
    if (typeof v === "object") {
      let keys = Object.keys(v);
      if (sortKeys) keys = sortedStrings(keys);
      if (keys.length === 0) return "{}";
      const pairs = keys.map((k) => jsonString(k, ensureAscii) + colon + enc(v[k], level + 1));
      if (indent === null) return "{" + pairs.join(item) + "}";
      const pad = "\n" + " ".repeat(indent * (level + 1));
      return "{" + pad + pairs.join(item + pad) + "\n" + " ".repeat(indent * level) + "}";
    }
    throw new TypeError(`Object of type ${typeof v} is not JSON serializable`);
  }
  return enc(value, 0);
}

/** datetime.now().astimezone().isoformat(timespec="seconds") */
export function isoNow(date = new Date()) {
  const p = (n, w = 2) => String(n).padStart(w, "0");
  const off = -date.getTimezoneOffset();
  const sign = off < 0 ? "-" : "+";
  const abs = Math.abs(off);
  return (
    `${p(date.getFullYear(), 4)}-${p(date.getMonth() + 1)}-${p(date.getDate())}` +
    `T${p(date.getHours())}:${p(date.getMinutes())}:${p(date.getSeconds())}` +
    `${sign}${p(Math.floor(abs / 60))}:${p(abs % 60)}`
  );
}

/** A thrown ValueError, for the places Python raises one. */
export class ValueError extends Error {}
