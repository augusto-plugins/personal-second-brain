// The approval gate's token: a stateless digest of what the owner approved.
//
// Binds the resolved file set and the redaction plan. NOT file contents: the
// vault is written continuously by scheduled agents, so a content-bound token
// would go stale in minutes and train everyone to re-run dry runs blindly. A
// membership change means the owner approved a different scope and must see it
// again; content-level leaks remain the fail-closed guard's job, which runs on
// real bytes at publish time regardless of any token.

import crypto from "node:crypto";
import * as publish from "../publish.mjs";
import { pyDumps, pyGet, pyList, pyTruthy, sortedStrings } from "../pycompat.mjs";

export function previewDigest(vaultRoot, composed, configName) {
  const files = publish.resolveFiles(vaultRoot, composed);
  const r = pyGet(composed, "redact", {});
  const plan = {
    config: configName,
    files,
    frontmatter_fields: sortedStrings(pyList(pyGet(r, "frontmatter_fields", []))),
    section_prefixes: sortedStrings(pyList(pyGet(r, "section_prefixes", []))),
    sections: sortedStrings(pyList(pyGet(r, "sections", []))),
    self_redact: pyTruthy(pyGet(r, "self_redact")) ? r.self_redact : null,
    bundles: sortedStrings(Object.keys(pyGet(composed, "bundle_globs", {}) || {})),
    manifest: pyTruthy(pyGet(composed, "manifest")),
    output_dir: pyGet(composed, "output_dir"),
    share_name: pyGet(composed, "share_name"),
  };
  const blob = Buffer.from(pyDumps(plan, { sortKeys: true }), "utf8");
  return crypto.createHash("sha256").update(blob).digest("hex").slice(0, 32);
}
