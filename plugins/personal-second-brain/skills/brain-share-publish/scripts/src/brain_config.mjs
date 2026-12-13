// Per-brain paths, so nothing in this engine hardcodes one person's vault.
//
// A brain declares itself with a .claude/brain.yml at its root. Every path the
// engine needs comes from there.

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { safeLoad } from "./yaml.mjs";
import { pyTruthy, pyGet } from "./pycompat.mjs";

export const BRAIN_FILE = path.join(".claude", "brain.yml");
export const REQUIRED = ["brain", "root", "configs"];

export class BrainConfigError extends Error {}

function isFile(p) {
  try {
    return fs.statSync(p).isFile();
  } catch {
    return false;
  }
}

/** Walk up from a directory to the nearest .claude/brain.yml. */
export function find(start) {
  let cur = path.resolve(String(start));
  for (;;) {
    const candidate = path.join(cur, BRAIN_FILE);
    if (isFile(candidate)) return candidate;
    const parent = path.dirname(cur);
    if (parent === cur) {
      throw new BrainConfigError(
        `no ${BRAIN_FILE} found at or above ${start}. Run the brain-share ` +
          "skill to set this brain up.",
      );
    }
    cur = parent;
  }
}

function expandUser(p) {
  const s = String(p);
  if (s === "~") return os.homedir();
  if (s.startsWith("~/") || (path.sep === "\\" && s.startsWith("~\\"))) {
    return path.join(os.homedir(), s.slice(2));
  }
  return s;
}

/** Read a brain.yml and resolve its paths to absolutes. */
export function load(file) {
  file = String(file);
  if (!isFile(file)) throw new BrainConfigError(`no brain config at ${file}`);
  let data = safeLoad(fs.readFileSync(file, "utf8").replace(/^﻿/, ""));
  if (!pyTruthy(data)) data = {};
  if (typeof data !== "object" || Array.isArray(data)) {
    throw new BrainConfigError(`${file} must be a YAML mapping of keys to values`);
  }

  const missing = REQUIRED.filter((k) => !pyTruthy(pyGet(data, k)));
  if (missing.length) {
    throw new BrainConfigError(`${file} is missing required key(s): ${missing.join(", ")}`);
  }

  // A relative root means "the directory holding the .claude/ that holds me".
  const brainDir = path.dirname(path.dirname(path.resolve(file)));
  const rawRoot = data.root;
  const root = path.isAbsolute(rawRoot) ? path.resolve(rawRoot) : path.resolve(brainDir, rawRoot);
  const rawConfigs = data.configs;
  const configs = path.isAbsolute(rawConfigs) ? path.resolve(rawConfigs) : path.resolve(root, rawConfigs);

  const engine = pyGet(data, "engine");
  const vendored = pyTruthy(engine) ? pyGet(engine, "vendored_at") : null;
  return {
    brain: data.brain,
    root,
    configs,
    python: pyGet(data, "python"),
    // Which share a bare invocation publishes. A scheduled job calls the
    // launcher with no arguments, so without this it has nothing to publish.
    default_config: pyGet(data, "default_config"),
    engine_vendored_at: pyTruthy(vendored) ? expandUser(vendored) : null,
  };
}
