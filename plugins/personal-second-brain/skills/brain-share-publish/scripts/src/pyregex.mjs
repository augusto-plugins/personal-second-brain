// Python `re` pattern -> JavaScript RegExp, for the guard's content patterns.
//
// The guard is the last wall before a file leaves someone's brain, so this
// translator is a whitelist, not a best effort. It reads the Python pattern
// token by token and writes the JavaScript one explicitly. Anything it does
// not recognize throws RegexTranslationError, and the publish stops: a
// pattern the guard cannot be sure it reads the way Python does must never be
// quietly weakened.
//
// Semantics it pins to Python's, because JS defaults differ:
//   . ^ $   only "\n" is a line break (JS also treats \r, U+2028, U+2029 so),
//           and without MULTILINE, $ also matches before a final "\n".
//   \w \d \s \b   Unicode-aware, as in Python 3 str patterns.
//   \A \Z   start and end of the whole string.
//   Python's flags (?i) (?m) (?s) (?x) at the start of the pattern.
//
// Refused (fail closed): possessive quantifiers, atomic groups, conditionals,
// (?#...) comments, scoped or mid-pattern inline flags, (?a)/(?L)/(?u),
// \N{...}, \W \S inside a class, multi-digit back-references, and any escape
// the Python grammar does not define.

export class RegexTranslationError extends Error {}

const W = "[\\p{L}\\p{N}_]";
const NW = "[^\\p{L}\\p{N}_]";
const WORD_BOUNDARY = `(?:(?<=${W})(?!${W})|(?<!${W})(?=${W}))`;
const NOT_WORD_BOUNDARY = `(?:(?<=${W})(?=${W})|(?<!${W})(?!${W}))`;
// Python str.isspace() characters.
const SPACE_CLASS = "\\t\\n\\v\\f\\r\\x1c-\\x1f \\x85\\xa0\\u1680\\u2000-\\u200a\\u2028\\u2029\\u202f\\u205f\\u3000";

const SYNTAX = new Set("\\^$.*+?()[]{}|/".split(""));
const hex = (s) => /^[0-9a-fA-F]+$/.test(s);
const VERBOSE_WS = new Set([" ", "\t", "\n", "\r", "\v", "\f"]);

function fail(pattern, why) {
  throw new RegexTranslationError(
    `cannot translate the guard pattern ${JSON.stringify(pattern)} to JavaScript: ${why}`,
  );
}

function literal(ch, inClass) {
  if (SYNTAX.has(ch)) return "\\" + ch;
  if (inClass && (ch === "-" || ch === "^")) return "\\" + ch;
  return ch;
}

function codePointEscape(cp) {
  return `\\u{${cp.toString(16)}}`;
}

/** Translate; returns { source, flags }. `multiline` is the re.MULTILINE the
 *  caller passes to re.search; the guard always sets it. */
export function translate(pattern, { multiline = false } = {}) {
  if (typeof pattern !== "string") fail(String(pattern), "the pattern is not a string");
  let rest = pattern;
  let ignoreCase = false;
  let dotAll = false;
  let verbose = false;
  let multi = multiline;

  // Global inline flags, only at the very start.
  for (;;) {
    const m = /^\(\?([A-Za-z]+)\)/.exec(rest);
    if (!m) break;
    for (const f of m[1]) {
      if (f === "i") ignoreCase = true;
      else if (f === "m") multi = true;
      else if (f === "s") dotAll = true;
      else if (f === "x") verbose = true;
      else fail(pattern, `inline flag (?${f}) is not supported`);
    }
    rest = rest.slice(m[0].length);
  }

  const c = Array.from(rest);
  const n = c.length;
  let i = 0;
  let out = "";

  const peek = (k = 0) => (i + k < n ? c[i + k] : undefined);

  function readEscapeCommon(inClass) {
    // c[i] is the char after the backslash. Returns JS source, advances i.
    const ch = c[i++];
    if (ch === undefined) fail(pattern, "pattern ends with a backslash");
    switch (ch) {
      case "a": return "\\x07";
      case "f": return "\\f";
      case "n": return "\\n";
      case "r": return "\\r";
      case "t": return "\\t";
      case "v": return "\\v";
      case "x": {
        const h = c.slice(i, i + 2).join("");
        if (h.length !== 2 || !hex(h)) fail(pattern, "\\x needs exactly two hex digits");
        i += 2;
        return `\\x${h}`;
      }
      case "u": {
        const h = c.slice(i, i + 4).join("");
        if (h.length !== 4 || !hex(h)) fail(pattern, "\\u needs exactly four hex digits");
        i += 4;
        return `\\u${h}`;
      }
      case "U": {
        const h = c.slice(i, i + 8).join("");
        if (h.length !== 8 || !hex(h) || parseInt(h, 16) > 0x10ffff) {
          fail(pattern, "\\U needs eight hex digits naming a valid code point");
        }
        i += 8;
        return codePointEscape(parseInt(h, 16));
      }
      case "N":
        return fail(pattern, "\\N{...} named characters are not supported");
      case "0": {
        let digits = "";
        while (digits.length < 2 && peek() !== undefined && /[0-7]/.test(peek())) digits += c[i++];
        return codePointEscape(parseInt("0" + digits, 8));
      }
      default:
        break;
    }
    if (/[1-9]/.test(ch)) {
      // Octal needs three digits with the first 0-3; anything else is a group
      // reference, and only a single-digit one is read.
      const three = ch + c.slice(i, i + 2).join("");
      if (/^[0-3][0-7]{2}$/.test(three)) {
        i += 2;
        return codePointEscape(parseInt(three, 8));
      }
      if (peek() !== undefined && /[0-9]/.test(peek())) {
        fail(pattern, "multi-digit back-references and octal escapes are not supported");
      }
      if (inClass) fail(pattern, "a back-reference inside a character class is not valid");
      return `\\${ch}`;
    }
    if (/[A-Za-z]/.test(ch)) return null; // class/anchor letters: caller decides
    return literal(ch, inClass); // escaped punctuation or non-ASCII: the character itself
  }

  while (i < n) {
    const ch = c[i];

    if (verbose && VERBOSE_WS.has(ch)) {
      i++;
      continue;
    }
    if (verbose && ch === "#") {
      while (i < n && c[i] !== "\n") i++;
      continue;
    }

    if (ch === "\\") {
      i++;
      const save = i;
      const common = readEscapeCommon(false);
      if (common !== null) {
        out += common;
        continue;
      }
      i = save;
      const e = c[i++];
      switch (e) {
        case "A": out += "(?<![\\s\\S])"; break;
        case "Z":
        case "z": out += "(?![\\s\\S])"; break;
        case "b": out += WORD_BOUNDARY; break;
        case "B": out += NOT_WORD_BOUNDARY; break;
        case "d": out += "\\p{Nd}"; break;
        case "D": out += "\\P{Nd}"; break;
        case "s": out += `[${SPACE_CLASS}]`; break;
        case "S": out += `[^${SPACE_CLASS}]`; break;
        case "w": out += W; break;
        case "W": out += NW; break;
        default: fail(pattern, `unsupported escape \\${e}`);
      }
      continue;
    }

    if (ch === "[") {
      i++;
      let cls = "[";
      if (peek() === "^") {
        cls += "^";
        i++;
      }
      if (peek() === "]") {
        cls += "\\]";
        i++;
      }
      let closed = false;
      while (i < n) {
        const k = c[i];
        if (k === "]") {
          i++;
          closed = true;
          break;
        }
        if (k === "[") {
          cls += "\\[";
          i++;
          continue;
        }
        if (k === "\\") {
          i++;
          const save = i;
          const common = readEscapeCommon(true);
          if (common !== null) {
            cls += common;
            continue;
          }
          i = save;
          const e = c[i++];
          switch (e) {
            case "b": cls += "\\x08"; break;
            case "d": cls += "\\p{Nd}"; break;
            case "D": cls += "\\P{Nd}"; break;
            case "s": cls += SPACE_CLASS; break;
            case "w": cls += "\\p{L}\\p{N}_"; break;
            case "W":
            case "S":
              fail(pattern, `\\${e} inside a character class is not supported`);
              break;
            default: fail(pattern, `unsupported escape \\${e} in a character class`);
          }
          continue;
        }
        cls += k === "-" ? "-" : SYNTAX.has(k) ? "\\" + k : k;
        i++;
      }
      if (!closed) fail(pattern, "unterminated character class");
      out += cls + "]";
      continue;
    }

    if (ch === "(") {
      if (peek(1) !== "?") {
        out += "(";
        i++;
        continue;
      }
      const tail = c.slice(i, i + 4).join("");
      if (tail.startsWith("(?:")) {
        out += "(?:";
        i += 3;
      } else if (tail.startsWith("(?=") || tail.startsWith("(?!")) {
        out += tail.slice(0, 3);
        i += 3;
      } else if (tail.startsWith("(?<=") || tail.startsWith("(?<!")) {
        out += tail;
        i += 4;
      } else if (tail.startsWith("(?P<")) {
        let j = i + 4;
        let name = "";
        while (j < n && c[j] !== ">") name += c[j++];
        if (j >= n || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)) fail(pattern, "bad group name");
        out += `(?<${name}>`;
        i = j + 1;
      } else if (tail.startsWith("(?P=")) {
        let j = i + 4;
        let name = "";
        while (j < n && c[j] !== ")") name += c[j++];
        if (j >= n || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)) fail(pattern, "bad group reference");
        out += `\\k<${name}>`;
        i = j + 1;
      } else if (tail.startsWith("(?>")) {
        fail(pattern, "atomic groups are not supported");
      } else if (tail.startsWith("(?(")) {
        fail(pattern, "conditional groups are not supported");
      } else if (tail.startsWith("(?#")) {
        fail(pattern, "(?#...) comments are not supported");
      } else {
        fail(pattern, "this (? construct is not supported (scoped or mid-pattern inline flags, or unknown)");
      }
      continue;
    }

    if (ch === ")" || ch === "|") {
      out += ch;
      i++;
      continue;
    }

    if (ch === "*" || ch === "+" || ch === "?") {
      out += ch;
      i++;
      if (peek() === "?") {
        out += "?";
        i++;
      } else if (peek() === "+") {
        fail(pattern, "possessive quantifiers are not supported");
      }
      continue;
    }

    if (ch === "{") {
      const m = /^\{(\d*)(?:(,)(\d*))?\}/.exec(c.slice(i).join(""));
      if (m && (m[1] !== "" || m[2] === ",")) {
        const lo = m[1] === "" ? "0" : m[1];
        out += m[2] === "," ? `{${lo},${m[3]}}` : `{${lo}}`;
        i += Array.from(m[0]).length;
        if (peek() === "?") {
          out += "?";
          i++;
        } else if (peek() === "+") {
          fail(pattern, "possessive quantifiers are not supported");
        }
      } else {
        out += "\\{";
        i++;
      }
      continue;
    }
    if (ch === "}") {
      out += "\\}";
      i++;
      continue;
    }
    if (ch === "]") {
      out += "\\]";
      i++;
      continue;
    }

    if (ch === ".") {
      out += dotAll ? "[\\s\\S]" : "[^\\n]";
      i++;
      continue;
    }
    if (ch === "^") {
      out += multi ? "(?<![^\\n])" : "(?<![\\s\\S])";
      i++;
      continue;
    }
    if (ch === "$") {
      out += multi ? "(?![^\\n])" : "(?=\\n?(?![\\s\\S]))";
      i++;
      continue;
    }

    out += literal(ch, false);
    i++;
  }

  const flags = "u" + (ignoreCase ? "i" : "");
  try {
    new RegExp(out, flags);
  } catch (e) {
    fail(pattern, `the translation is not a valid JavaScript pattern (${e.message})`);
  }
  return { source: out, flags };
}

const ASTRAL = /[\ud800-\udfff]/;

/** Compile for the guard: a Python pattern searched with re.MULTILINE.
 *  Returns { test(text) } with re.search's yes/no answer.
 *
 *  V8 can begin an unanchored unicode-mode match between the two halves of an
 *  astral character, which makes zero-width patterns (^ and $ among them)
 *  match where Python's never do. Text with no surrogates cannot trigger that,
 *  so it takes the plain fast path; anything else is scanned one code point at
 *  a time with a sticky copy of the pattern, which is exactly Python's search. */
export function compileGuardPattern(pattern) {
  const { source, flags } = translate(pattern, { multiline: true });
  const plain = new RegExp(source, flags);
  const sticky = new RegExp(source, flags + "y");
  return {
    test(text) {
      if (!ASTRAL.test(text)) return plain.test(text);
      for (let i = 0; i <= text.length; ) {
        sticky.lastIndex = i;
        if (sticky.test(text)) return true;
        const c = text.charCodeAt(i);
        i += c >= 0xd800 && c <= 0xdbff && i + 1 < text.length ? 2 : 1;
      }
      return false;
    },
  };
}
