// Shared helpers for the test suites.

import fs from "node:fs";
import os from "node:os";
import path from "node:path";

/** A temp directory, removed when the callback finishes. */
export function withTmp(fn) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "bs-test-"));
  try {
    return fn(d);
  } finally {
    fs.rmSync(d, { recursive: true, force: true });
  }
}

/** A temp directory removed by t.after (for node:test). */
export function tmpFor(t) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "bs-test-"));
  t.after(() => fs.rmSync(d, { recursive: true, force: true }));
  return d;
}

/** Write {relpath: text|Buffer} under root, as bytes (never newline-translated). */
export function makeVault(root, files) {
  for (const [rel, content] of Object.entries(files)) {
    const p = path.join(root, ...rel.split("/"));
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, typeof content === "string" ? Buffer.from(content, "utf8") : content);
  }
}

export const read = (...parts) => fs.readFileSync(path.join(...parts), "utf8");
export const exists = (...parts) => fs.existsSync(path.join(...parts));

/** {relpath: Buffer} for every file under root. */
export function readTree(root) {
  const out = {};
  (function walk(dir, rel) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const r = rel ? `${rel}/${e.name}` : e.name;
      if (e.isDirectory()) walk(path.join(dir, e.name), r);
      else if (e.isFile()) out[r] = fs.readFileSync(path.join(dir, e.name));
    }
  })(root, "");
  return out;
}
