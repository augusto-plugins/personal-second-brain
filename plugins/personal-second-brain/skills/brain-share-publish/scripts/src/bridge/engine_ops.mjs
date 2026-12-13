// The adapter's engine calls. Thin on purpose.
//
// runPublish calls publish.publish, the same function the CLI launcher runs.
// Walls, redaction, the fail-closed guard, staging then sync: all of it is that
// one code path, and the engine_ops tests pin the routing. This module adds
// only what Desktop needs around it: the token gate, the lock, captured output,
// and bookkeeping.
//
// An unreachable vault must never read as an empty one: publishing prunes
// paths absent from the projection, so resolving zero files against an
// unsynced Drive folder would wipe the recipient's copy. Both dry_run and
// publish therefore refuse before the engine sees an empty resolve.

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import * as brainConfig from "../brain_config.mjs";
import * as profile from "../profile.mjs";
import * as publish from "../publish.mjs";
import { safeLoad, YAMLError } from "../yaml.mjs";
import * as store from "./store.mjs";
import * as tokens from "./tokens.mjs";
import { isoNow, pyGet, pyTruthy, sortedStrings } from "../pycompat.mjs";
import { pyRepr } from "../walls.mjs";

/** A refusal with a message meant for the owner's eyes. */
export class EngineOpsError extends Error {}

// What the adapter calls to publish. A test replaces `hooks.publish` to prove
// the routing; nothing else does.
export const hooks = { publish: publish.publish };

const now = () => isoNow();

export function loadBrain(brainYml = null) {
  const file = brainYml || store.defaultBrainYml();
  if (!file) {
    throw new EngineOpsError("no brain is registered yet; call status with the vault path once");
  }
  let brain;
  try {
    brain = brainConfig.load(file);
  } catch (e) {
    if (e instanceof brainConfig.BrainConfigError) throw new EngineOpsError(e.message);
    throw e;
  }
  brain.brain_yml = path.resolve(String(file));
  return brain;
}

const isDir = (p) => {
  try {
    return fs.statSync(p).isDirectory();
  } catch {
    return false;
  }
};
const isFile = (p) => {
  try {
    return fs.statSync(p).isFile();
  } catch {
    return false;
  }
};

export function listConfigs(brain) {
  const d = brain.configs;
  if (!isDir(d)) return [];
  return sortedStrings(
    fs
      .readdirSync(d, { withFileTypes: true })
      .filter((e) => e.name.endsWith(".yml") && e.name !== "_library.yml" && isFile(path.join(d, e.name)))
      .map((e) => e.name),
  );
}

/** Absolute path of a share config, and the one place a caller-supplied config
 *  name is sanitized. `config` arrives as a tool argument, so without this a
 *  name like "../rogue.yml" would steer real redacted output, lock files, and
 *  state writes outside the brain's configs directory. Same rule
 *  configs.writeShareConfig enforces on the way in. */
export function configPath(brain, configName) {
  const name = configName.endsWith(".yml") ? configName : configName + ".yml";
  if (name.includes("/") || name.includes("\\") || name.startsWith(".")) {
    throw new EngineOpsError(`config name ${pyRepr(configName)} must be a bare filename like sam.yml`);
  }
  return path.join(brain.configs, name);
}

function rawConfig(brain, configName) {
  const file = configPath(brain, configName);
  if (!isFile(file)) throw new EngineOpsError(`no share config at ${file}`);
  try {
    const v = safeLoad(fs.readFileSync(file, "utf8").replace(/^﻿/, ""));
    return pyTruthy(v) ? v : {};
  } catch (e) {
    if (e instanceof YAMLError) {
      throw new EngineOpsError(`share config ${path.basename(file)} is not valid YAML: ${e.message}`);
    }
    throw e;
  }
}

export function composed(brain, configName) {
  const raw = rawConfig(brain, configName);
  try {
    return profile.resolve(raw, brain.configs);
  } catch (e) {
    if (e instanceof profile.ProfileError) throw new EngineOpsError(`REFUSING: ${e.message}`);
    throw e;
  }
}

export function ensureResolvable(brain, cfg) {
  const root = brain.root;
  if (!isDir(root)) {
    throw new EngineOpsError(
      `vault root ${root} is not reachable; refusing, because an ` +
        "unreachable vault must never read as an empty one",
    );
  }
  if (publish.resolveFiles(brain.root, cfg).length === 0) {
    throw new EngineOpsError(
      "resolved to zero files: the vault may not be synced, may have " +
        "moved, or every include glob went stale; refusing before " +
        "anything is pruned from the recipient's copy",
    );
  }
}

/** Run the engine and capture what it prints. Nothing is redirected
 *  process-wide, so overlapping calls cannot cross their reports: each has its
 *  own sink. stdout text comes first, then stderr, as the adapter has always
 *  reported them. */
export function callPublish(cfg, brain, { dryRun = false, configPath: cp = null } = {}) {
  const io = publish.captureIo();
  const rc = hooks.publish({
    configPath: cp,
    config: cfg,
    dryRun,
    vaultRoot: brain.root,
    brainName: brain.brain,
    io,
  });
  return [rc, io.out() + io.err()];
}

/** Hold the per-share lock while `fn` runs. */
export function withShareLock(configName, fn, staleAfterSeconds = 3600) {
  const lock = path.join(store.dataDir(), configName + ".lock");
  try {
    const st = fs.statSync(lock);
    if (Date.now() / 1000 - st.mtimeMs / 1000 > staleAfterSeconds) {
      try {
        fs.unlinkSync(lock); // a crashed publish must not wedge the share forever
      } catch {
        // someone else got it first
      }
    }
  } catch {
    // no lock file
  }
  let fd;
  try {
    fd = fs.openSync(lock, fs.constants.O_CREAT | fs.constants.O_EXCL | fs.constants.O_WRONLY);
  } catch (e) {
    if (e.code === "EEXIST") {
      throw new EngineOpsError(`a publish of ${configName} is already in progress; try again shortly`);
    }
    throw e;
  }
  fs.closeSync(fd);
  try {
    return fn();
  } finally {
    try {
      fs.unlinkSync(lock);
    } catch {
      // already gone
    }
  }
}

export function runDry(brainYml, configName) {
  const brain = loadBrain(brainYml);
  const cfg = composed(brain, configName);
  ensureResolvable(brain, cfg);
  const [rc, report] = callPublish(cfg, brain, { dryRun: true, configPath: configPath(brain, configName) });
  let token = null;
  if (rc === 0) token = tokens.previewDigest(brain.root, cfg, configName);
  return { rc, report, preview_token: token };
}

export function runPublish(brainYml, configName, previewToken) {
  const brain = loadBrain(brainYml);
  const cfg = composed(brain, configName);
  ensureResolvable(brain, cfg);
  if (!previewToken) {
    throw new EngineOpsError(
      "publish requires the preview_token from a dry_run the owner has " +
        "seen and approved; run dry_run first",
    );
  }
  const current = tokens.previewDigest(brain.root, cfg, configName);
  if (previewToken !== current) {
    throw new EngineOpsError(
      "preview token is stale: the share's file set or redaction plan " +
        "changed since that dry run; re-run dry_run and show the owner " +
        "what changed",
    );
  }
  return withShareLock(configName, () => {
    const [rc, report] = callPublish(cfg, brain, { configPath: configPath(brain, configName) });
    if (rc === 0) {
      store.updateShareState(configName, {
        approved_digest: current,
        approved_at: now(),
        last_publish_at: now(),
        last_result: "ok",
      });
    } else {
      store.updateShareState(configName, { last_result: "failed" });
    }
    return { rc, report };
  });
}

function writable(d) {
  if (!isDir(d)) {
    // Never create it: a typo'd or unmounted destination must read as absent
    // rather than be silently conjured as a local folder that shadows the real
    // one. Judge the nearest existing ancestor, since publish itself mkdirs on
    // demand at publish time.
    let anc = path.dirname(path.resolve(d));
    while (!fs.existsSync(anc) && anc !== path.dirname(anc)) anc = path.dirname(anc);
    try {
      fs.accessSync(anc, fs.constants.W_OK);
      return true;
    } catch {
      return false;
    }
  }
  const probe = path.join(d, ".brain-sharing-write-probe");
  try {
    fs.writeFileSync(probe, "");
    fs.unlinkSync(probe);
    return true;
  } catch {
    return false;
  }
}

/** Prove the walls-missing refusal fires, in a sandbox. Replaces asking the
 *  owner to move their real brain_walls.py aside: same proof, nobody touches
 *  live files. */
function failClosedOk() {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "brain-share-probe-"));
  try {
    fs.writeFileSync(path.join(d, "_library.yml"), "bundles: {}\npacks: {}\nclearances: {}\n");
    try {
      profile.resolve(
        { recipient: "probe", relationship: "arms-length", output_dir: d, include: ["*.md"] },
        d,
      );
    } catch (e) {
      if (e instanceof profile.ProfileError) return true;
      throw e;
    }
    return false;
  } finally {
    fs.rmSync(d, { recursive: true, force: true });
  }
}

export function status(vaultPath = null) {
  let brain;
  if (vaultPath) {
    let brainYml;
    try {
      brainYml = brainConfig.find(vaultPath);
    } catch (e) {
      if (e instanceof brainConfig.BrainConfigError) throw new EngineOpsError(e.message);
      throw e;
    }
    store.registerBrain(brainYml);
    brain = loadBrain(brainYml);
  } else {
    brain = loadBrain(null);
  }
  const shares = [];
  for (const name of listConfigs(brain)) {
    const st = store.shareState(name);
    const entry = {
      config: name,
      last_publish_at: st.last_publish_at ?? null,
      last_result: st.last_result ?? null,
    };
    try {
      const cfg = composed(brain, name);
      entry.output_dir_exists = isDir(cfg.output_dir);
      entry.output_writable = writable(cfg.output_dir);
      const current = tokens.previewDigest(brain.root, cfg, name);
      entry.scope_changed_since_approval = Boolean(st.approved_digest && st.approved_digest !== current);
    } catch (e) {
      if (!(e instanceof EngineOpsError)) throw e;
      entry.error = e.message;
    }
    shares.push(entry);
  }
  return {
    brain: brain.brain,
    vault_root: brain.root,
    brain_yml: brain.brain_yml,
    fail_closed_check: failClosedOk(),
    shares,
  };
}

const PY_FLOAT = /^[+-]?(?:(?:\d+(?:_\d+)*)(?:\.(?:\d+(?:_\d+)*)?)?|\.\d+(?:_\d+)*)(?:[eE][+-]?\d+(?:_\d+)*)?$/;
function pyFloat(text) {
  const s = text.trim();
  if (/^[+-]?(?:inf|infinity)$/i.test(s)) return s.startsWith("-") ? -Infinity : Infinity;
  if (/^[+-]?nan$/i.test(s)) return NaN;
  if (!PY_FLOAT.test(s)) return null;
  return Number(s.replace(/_/g, ""));
}

/** Cadence in hours. Accepts 12, '12h', '2d', '30m'; default 24. */
export function parseEvery(value) {
  if (value === null || value === undefined) return 24.0;
  if (typeof value === "boolean") return value ? 1.0 : 0.0;
  if (typeof value === "number") return value;
  const s = String(value).trim().toLowerCase();
  const units = { h: 1.0, d: 24.0, m: 1.0 / 60.0 };
  const bad = () =>
    new EngineOpsError(
      `refresh_every value ${pyRepr(value)} is not a valid cadence; use a ` +
        "number of hours or forms like '12h', '2d', '30m'",
    );
  const last = s.slice(-1);
  if (s && Object.prototype.hasOwnProperty.call(units, last) && s.slice(0, -1)) {
    const n = pyFloat(s.slice(0, -1));
    if (n === null) throw bad();
    return n * units[last];
  }
  const n = pyFloat(s);
  if (n === null) throw bad();
  return n;
}

/** Best-effort refresh of approved, stale shares. No token: the owner approved
 *  a scope rule, the guard still runs on every publish, and a refresh that
 *  waited for approval would just mean shares silently stop updating. Yields to
 *  the event loop between shares so the server keeps answering while it runs. */
export async function refreshDue(brainYml = null, deadlineSeconds = 120) {
  const started = Date.now();
  const results = [];
  let brain;
  try {
    brain = loadBrain(brainYml);
  } catch (e) {
    if (e instanceof EngineOpsError) return [{ config: null, skipped: e.message }];
    throw e;
  }
  for (const name of listConfigs(brain)) {
    await new Promise((r) => setImmediate(r));
    if ((Date.now() - started) / 1000 > deadlineSeconds) {
      results.push({ config: name, skipped: "deadline reached" });
      continue;
    }
    const st = store.shareState(name);
    if (!st.approved_digest) {
      results.push({
        config: name,
        skipped:
          "never approved interactively; refresh only " +
          "maintains shares an owner has approved once",
      });
      continue;
    }
    let rc;
    try {
      const raw = rawConfig(brain, name);
      const everyH = parseEvery(pyGet(raw, "refresh_every"));
      const last = st.last_publish_at;
      if (last) {
        const t = Date.parse(last);
        if (Number.isNaN(t)) throw new SyntaxError(`Invalid isoformat string: ${pyRepr(last)}`);
        const ageSeconds = (Date.now() - t) / 1000;
        if (ageSeconds < everyH * 3600) {
          results.push({ config: name, skipped: "fresh" });
          continue;
        }
      }
      const cfg = composed(brain, name);
      ensureResolvable(brain, cfg);
      withShareLock(name, () => {
        const [code, report] = callPublish(cfg, brain, { configPath: configPath(brain, name) });
        rc = code;
        if (code === 0) {
          store.updateShareState(name, { last_publish_at: now(), last_result: "ok", last_error: null });
        } else {
          store.updateShareState(name, { last_result: "failed", last_error: Array.from(report).slice(-500).join("") });
        }
      });
    } catch (e) {
      if (!(e instanceof EngineOpsError)) throw e;
      store.updateShareState(name, { last_result: `refresh failed: ${e.message}` });
      results.push({ config: name, error: e.message });
      continue;
    }
    results.push({ config: name, rc });
  }
  return results;
}
