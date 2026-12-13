// Fail-closed guard: re-scan the projected output for anything that must never
// leak. Runs on the staging copy before it is swapped into the shared folder,
// so a redaction miss aborts the publish instead of shipping.

import fs from "node:fs";
import path from "node:path";
import { cmpPath, tryReadTextUniversal } from "./pycompat.mjs";
import { pathIsWalled } from "./walls.mjs";
import { compileGuardPattern } from "./pyregex.mjs";

function walkFiles(dir, rel, out) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    const r = rel ? `${rel}/${e.name}` : e.name;
    let isDir = e.isDirectory();
    let isFile = e.isFile();
    if (e.isSymbolicLink()) {
      // A symlink to a file is a file. A symlink to a directory is not
      // descended into, as pathlib's rglob does not.
      isDir = false;
      try {
        isFile = fs.statSync(full).isFile();
      } catch {
        continue;
      }
    }
    if (isDir) walkFiles(full, r, out);
    else if (isFile) out.push(r);
  }
}

/** Walk every file under outputDir, of any type. Return a list of
 *  [relpath, kind, detail] violations: forbidden content regexes matched in a
 *  file, and forbidden path fragments found in a file's relative path. Empty
 *  list means the projection is clean.
 *
 *  The path-fragment wall check runs on every file regardless of type, so a
 *  non-markdown file dropped into a walled folder (a PDF, a chart, an xlsx) is
 *  still caught. Content patterns only run on files that decode as UTF-8 text.
 *  A file that does not decode cannot be scanned, so it is a violation: the
 *  publish leaves non-text files out before staging, and one that gets here
 *  anyway must not ship.
 *
 *  A content pattern the translator cannot read throws, and the publish stops. */
export function scanOutputDir(outputDir, contentPatterns, pathFragments) {
  // Compile first: an untranslatable pattern must stop the run even when the
  // projection is empty or holds only binary files.
  const compiled = [...contentPatterns].map((pat) => [pat, compileGuardPattern(pat)]);
  const rels = [];
  walkFiles(outputDir, "", rels);
  rels.sort(cmpPath);
  const violations = [];
  for (const rel of rels) {
    for (const frag of pathFragments) {
      if (pathIsWalled(rel, [frag])) violations.push([rel, "path", frag]);
    }
    const text = tryReadTextUniversal(path.join(outputDir, ...rel.split("/")));
    // The publish skips every non-text file before staging, so one found here
    // means that skip failed: stop rather than ship bytes no pattern can scan.
    if (text === null) {
      violations.push([rel, "binary", "not text"]);
      continue;
    }
    for (const [pat, re] of compiled) {
      if (re.test(text)) violations.push([rel, "content", pat]);
    }
  }
  return violations;
}
