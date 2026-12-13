// Where things live, resolved from the running file rather than from any
// environment variable: the bundle sits at <plugin>/skills/brain-share-
// publish/scripts/dist/brain-share.mjs, or at <engine home>/<version>/ once
// vendored.

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

/** Real path of the file this module was bundled into. */
export function engineFile(importMetaUrl) {
  return fs.realpathSync(fileURLToPath(importMetaUrl));
}

/** The plugin root, four levels above the dist folder. */
export function pluginRootFrom(engineDir) {
  return path.resolve(engineDir, "..", "..", "..", "..");
}

export function brainSharingHome() {
  return process.env.BRAIN_SHARING_HOME || path.join(os.homedir(), ".local", "share", "brain-sharing");
}

export function pluginVersion(engineDir) {
  const manifest = path.join(pluginRootFrom(engineDir), ".claude-plugin", "plugin.json");
  try {
    return JSON.parse(fs.readFileSync(manifest, "utf8")).version;
  } catch {
    return null;
  }
}
