// Pure redaction functions for the shared-brain projection.
//
// No I/O and no config here so each function is unit-testable in isolation.
// Each takes note text and returns redacted text.

import { pyStrip } from "./pycompat.mjs";

export const FRONTMATTER_DELIM = "---";

/** Remove top-level scalar frontmatter lines whose key is in `fields`.
 *
 *  Only the first YAML frontmatter block (between the first pair of `---`
 *  lines at the very top) is touched. The body is left untouched. Safe on
 *  notes with no frontmatter. */
export function stripFrontmatterFields(text, fields) {
  if (!fields || fields.length === 0) return text;
  const lines = text.split("\n");
  if (lines.length === 0 || pyStrip(lines[0]) !== FRONTMATTER_DELIM) return text;
  let close = null;
  for (let i = 1; i < lines.length; i++) {
    if (pyStrip(lines[i]) === FRONTMATTER_DELIM) {
      close = i;
      break;
    }
  }
  if (close === null) return text;
  const fieldset = new Set(fields);
  const kept = [lines[0]];
  for (let i = 1; i < close; i++) {
    const line = lines[i];
    const colon = line.indexOf(":");
    const key = colon >= 0 ? pyStrip(line.slice(0, colon)) : null;
    if (key !== null && fieldset.has(key)) continue;
    kept.push(line);
  }
  kept.push(...lines.slice(close));
  return kept.join("\n");
}

/** Remove every `## <title>` H2 section whose title (the text after `## `)
 *  satisfies `predicate`. A section runs from its heading through the line
 *  before the next `# ` or `## ` heading, or EOF; H3+ headings inside are
 *  consumed with it. */
function stripMatchingSections(text, predicate) {
  const lines = text.split("\n");
  const out = [];
  let i = 0;
  const n = lines.length;
  while (i < n) {
    const line = lines[i];
    if (line.startsWith("## ") && predicate(pyStrip(line.slice(3)))) {
      i++;
      while (i < n) {
        const nxt = lines[i];
        const isH2 = nxt.startsWith("## ");
        const isH1 = nxt.startsWith("# ") && !nxt.startsWith("## ");
        if (isH2 || isH1) break;
        i++;
      }
      continue;
    }
    out.push(line);
    i++;
  }
  return out.join("\n");
}

/** Remove `## <title>` H2 sections whose exact title is in `titles`. */
export function stripSections(text, titles) {
  if (!titles || titles.length === 0) return text;
  const titleset = new Set(titles.map((t) => pyStrip(t)));
  return stripMatchingSections(text, (title) => titleset.has(title));
}

/** Remove `## <title>` H2 sections whose title starts with one of `prefixes`.
 *  Prefix matching keeps redaction aligned with the guard's prefix patterns,
 *  so heading variants (e.g. "Team Health & Morale", "Team Health and
 *  Morale") are all removed, not just the exact title. */
export function stripSectionPrefixes(text, prefixes) {
  if (!prefixes || prefixes.length === 0) return text;
  const pfx = prefixes.map((p) => pyStrip(p));
  return stripMatchingSections(text, (title) => pfx.some((p) => title.startsWith(p)));
}
