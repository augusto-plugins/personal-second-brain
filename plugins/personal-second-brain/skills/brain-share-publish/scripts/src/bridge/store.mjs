// Server-side persistence: which brain, and per-share publish state.
//
// Lives in ${CLAUDE_PLUGIN_DATA} (falling back to ~/.local/share/brain-sharing/
// desktop for manual runs) because startup refresh runs with no agent in the
// loop and must remember where the vault is. Corrupt files degrade to empty:
// losing a bookmark must never block a publish or a refresh. Per-share state
// lives in one file per share, written atomically, so concurrent publishes of
// different shares cannot lose each other's bookkeeping.

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import * as brainConfig from "../brain_config.mjs";
import { pyDumps } from "../pycompat.mjs";

export const REGISTRY = "registry.json";

// One file per share: concurrent publishes of DIFFERENT shares touch
// different files, so they cannot lose each other's bookkeeping. Writes for
// the SAME share are serialized by engine_ops.withShareLock.
const stateFile = (configName) => `state-${configName}.json`;

export function dataDir() {
  const base = process.env.CLAUDE_PLUGIN_DATA;
  const d = base ? base : path.join(os.homedir(), ".local", "share", "brain-sharing", "desktop");
  fs.mkdirSync(d, { recursive: true });
  return d;
}

function read(name) {
  const p = path.join(dataDir(), name);
  let text;
  try {
    if (!fs.statSync(p).isFile()) return {};
    text = new TextDecoder("utf-8", { fatal: true }).decode(fs.readFileSync(p));
  } catch {
    return {};
  }
  try {
    const loaded = JSON.parse(text);
    return loaded !== null && typeof loaded === "object" && !Array.isArray(loaded) ? loaded : {};
  } catch {
    return {};
  }
}

function write(name, obj) {
  const d = dataDir();
  const tmp = path.join(d, name + ".tmp");
  fs.writeFileSync(tmp, Buffer.from(pyDumps(obj, { indent: 2, sortKeys: true }) + "\n", "utf8"));
  fs.renameSync(tmp, path.join(d, name));
}

export function registerBrain(brainYml) {
  const brain = brainConfig.load(brainYml); // raises BrainConfigError on junk
  const reg = read(REGISTRY);
  reg.default = path.resolve(String(brainYml));
  write(REGISTRY, reg);
  return brain;
}

export function defaultBrainYml() {
  return read(REGISTRY).default ?? null;
}

export const shareState = (configName) => read(stateFile(configName));

export function updateShareState(configName, fields) {
  const cur = read(stateFile(configName));
  Object.assign(cur, fields);
  write(stateFile(configName), cur);
}
