// Validated writes for the share-config artifacts in .claude/shared-brain/.
//
// Two prose hard rules become mechanical here: a topic config must never
// declare packs (the audience union is the only source), and an existing
// config is never silently overwritten. Wall pre-checking is deliberately NOT
// done here (it would be a second, approximate implementation of wall logic
// that invites treating the guard as redundant); the fail-closed guard at
// publish time remains the enforcement.

import fs from "node:fs";
import path from "node:path";
import { safeLoad, YAMLError } from "../yaml.mjs";
import { hasKey, pyTruthy } from "../pycompat.mjs";
import { pyRepr } from "../walls.mjs";

/** A refusal with a message meant for the owner's eyes. */
export class ConfigWriteError extends Error {}

export function writeShareConfig(configsDir, filename, yamlText, amend = false) {
  if (filename.includes("/") || filename.includes("\\") || filename.startsWith(".")) {
    throw new ConfigWriteError(`config filename ${pyRepr(filename)} must be a bare name`);
  }
  if (!filename.endsWith(".yml")) {
    throw new ConfigWriteError(`config filename ${pyRepr(filename)} must end in .yml`);
  }
  let parsed;
  try {
    parsed = safeLoad(yamlText);
  } catch (e) {
    if (e instanceof YAMLError) throw new ConfigWriteError(`not valid YAML: ${e.message}`);
    throw e;
  }
  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new ConfigWriteError("a share config must be a YAML mapping");
  }
  if (pyTruthy(parsed.audience) && hasKey(parsed, "packs")) {
    throw new ConfigWriteError(
      "a topic config must never declare packs; the audience union is " +
        "the only source of how much everyone sees",
    );
  }
  // First run on a fresh brain: nothing has created .claude/shared-brain yet,
  // so the very first _library.yml write would die on a bare ENOENT.
  fs.mkdirSync(configsDir, { recursive: true });
  const file = path.join(configsDir, filename);
  const created = !fs.existsSync(file);
  if (!created && !amend) {
    throw new ConfigWriteError(
      `${filename} already exists; pass amend=true to change an existing share deliberately`,
    );
  }
  fs.writeFileSync(file, Buffer.from(yamlText, "utf8"));
  let kind;
  if (filename === "_library.yml") kind = "library";
  else if (pyTruthy(parsed.audience)) kind = "topic";
  else kind = "recipient";
  return { path: file, created, kind };
}
