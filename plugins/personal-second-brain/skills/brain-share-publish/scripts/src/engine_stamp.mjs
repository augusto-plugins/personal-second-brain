// Engine provenance: what is vendored, and is it still what the plugin ships?
//
// `install-engine` copies the engine to a stable path outside the plugin so a
// scheduled job survives the plugin cache moving on update. The cost of that
// decoupling is drift: the vendored copy keeps running long after the plugin
// changed, and nothing noticed. This module is what notices.
//
// Staleness is answered by a digest of the engine payload, computed the same
// way on both sides, NOT by comparing version numbers. The plugin version
// bumps for documentation and skill-prose changes that do not touch a line of
// engine code, and warning "your engine is stale" on those would train the
// owner to ignore the warning, which is the one thing it cannot afford. A
// digest says only what is true: the code that runs here differs, or it does
// not.
//
// The payload is what actually gets vendored and run: the one bundled file,
// brain-share.mjs. The stamp file itself is outside it (or writing the stamp
// would change the digest it records).
//
// Nothing here reads YAML or reaches the network, so `check-engine` still
// answers on a machine where the engine itself could not run.

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { pyDumps, cmpStr } from "./pycompat.mjs";

export const STAMP_NAME = "engine-stamp.json";
export const ENGINE_FILE = "brain-share.mjs";
// What the Python engine vendored. Only named here so an old copy can be told
// apart from "nothing installed".
export const LEGACY_PACKAGE_NAME = "shared_brain";

// Digest format. Bump only if the hashing scheme itself changes; an older stamp
// then reads as unknown rather than being silently compared against a digest
// that was computed by different rules.
export const DIGEST_VERSION = 1;

function isFile(p) {
  try {
    return fs.statSync(p).isFile();
  } catch {
    return false;
  }
}
function isDir(p) {
  try {
    return fs.statSync(p).isDirectory();
  } catch {
    return false;
  }
}

/** The files whose bytes define this engine, as [relative posix path, path],
 *  sorted by relative path so the digest does not depend on filesystem order. */
export function payloadFiles(root) {
  const found = [];
  const engine = path.join(root, ENGINE_FILE);
  if (isFile(engine)) found.push([ENGINE_FILE, engine]);
  return found.sort((a, b) => cmpStr(a[0], b[0]));
}

/** sha256 over the payload's paths and bytes.
 *
 *  The path is hashed alongside the content so that moving or renaming a
 *  module registers as a change, not just editing one. Both are followed by a
 *  NUL so that concatenation cannot be ambiguous. */
export function payloadDigest(root) {
  const h = crypto.createHash("sha256");
  for (const [rel, p] of payloadFiles(root)) {
    h.update(Buffer.from(rel, "utf8"));
    h.update(Buffer.from([0]));
    h.update(fs.readFileSync(p));
    h.update(Buffer.from([0]));
  }
  return h.digest("hex");
}

/** The record install-engine leaves beside the vendored copy. */
export function buildStamp(root, version, source = null, installedAt = null) {
  return {
    digest_version: DIGEST_VERSION,
    engine_version: version,
    payload_sha256: payloadDigest(root),
    installed_at: installedAt,
    installed_from: source,
  };
}

export function writeStamp(root, stamp) {
  const p = path.join(root, STAMP_NAME);
  fs.writeFileSync(p, Buffer.from(pyDumps(stamp, { indent: 2, sortKeys: true }) + "\n", "utf8"));
  return p;
}

/** The vendored copy's stamp, or null when absent or unreadable.
 *
 *  Unreadable is deliberately not an error: a corrupt stamp should degrade to
 *  "I cannot tell" and let the caller re-vendor, never abort a publish. */
export function readStamp(root) {
  const p = path.join(root, STAMP_NAME);
  if (!isFile(p)) return null;
  try {
    const stamp = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(fs.readFileSync(p)));
    return stamp !== null && typeof stamp === "object" && !Array.isArray(stamp) ? stamp : null;
  } catch {
    return null;
  }
}

/** Is the vendored engine still the one the plugin ships?
 *
 *  Returns an object with `status` in:
 *    not_installed  nothing vendored at that path
 *    legacy_python  a Python engine from before the Node port is vendored
 *                   there; install-engine replaces it
 *    current        the payload that would install is the payload installed
 *    stale          it is not, so re-running install-engine changes what runs
 *
 *  Both sides are hashed from disk. The stamp is provenance (which version,
 *  when, from where) and never decides the verdict: trusting its recorded
 *  digest would miss an edit made directly to the vendored copy. A missing or
 *  corrupt stamp therefore costs detail in the report, not the answer. */
export function compare(pluginRoot, vendoredRoot) {
  const pluginDigest = payloadDigest(pluginRoot);
  const vendored = String(vendoredRoot);

  if (isDir(vendored) && !isFile(path.join(vendored, ENGINE_FILE))) {
    const legacy = isDir(path.join(vendored, LEGACY_PACKAGE_NAME)) || isFile(path.join(vendored, "publish-brain"));
    if (legacy) {
      return {
        status: "legacy_python",
        plugin_digest: pluginDigest,
        vendored_digest: null,
        stamp: readStamp(vendored),
      };
    }
  }
  if (!isDir(vendored) || !isFile(path.join(vendored, ENGINE_FILE))) {
    return { status: "not_installed", plugin_digest: pluginDigest, vendored_digest: null, stamp: null };
  }

  const vendoredDigest = payloadDigest(vendored);
  return {
    status: vendoredDigest === pluginDigest ? "current" : "stale",
    plugin_digest: pluginDigest,
    vendored_digest: vendoredDigest,
    stamp: readStamp(vendored),
  };
}
