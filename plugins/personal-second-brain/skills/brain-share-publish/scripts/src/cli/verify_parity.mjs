// Prove a brain's projection is unchanged when it moves from a local engine
// copy to the vendored plugin engine.
//
// Usage: verify-parity <brain-root> <old-engine-dir> <config-name.yml>
//
// The brain source is pinned to the brain's current HEAD via a temporary
// detached worktree, because a live brain is written continuously by scheduled
// agents and an unpinned comparison lets that churn masquerade as a parity
// failure.
//
// Run from the plugin, not from the vendored engine: this is a migration and
// maintenance tool, so install-engine deliberately does not make it part of the
// vendored copy's job. It needs BOTH engines present to compare them.

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import * as engineStamp from "../engine_stamp.mjs";
import { processIo } from "../publish.mjs";
import { brainSharingHome } from "./paths.mjs";
import { safeLoad } from "../yaml.mjs";
import * as profile from "../profile.mjs";
import * as publish from "../publish.mjs";
import { cmpPath } from "../pycompat.mjs";

const SKIP = new Set([".shared-brain-manifest.json", "README-READ-ONLY.md"]);

function tree(root) {
  const out = new Map();
  (function walk(dir, rel) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const r = rel ? `${rel}/${e.name}` : e.name;
      const full = path.join(dir, e.name);
      if (e.isDirectory()) walk(full, r);
      else if (e.isFile() && !SKIP.has(r)) out.set(r, fs.readFileSync(full));
    }
  })(root, "");
  return out;
}

/** The engine side of one run: what the old script did with `python -c`. Run in
 *  a child so each engine is the file it claims to be. */
export function parityRun(argv, io = processIo) {
  const [brain, config, out, pin, label] = argv;
  const configs = path.join(brain, ".claude", "shared-brain");
  const cfg = profile.resolve(safeLoad(fs.readFileSync(path.join(configs, config), "utf8")), configs);
  cfg.output_dir = out;
  const rc = publish.publish({ config: cfg, vaultRoot: pin, io });
  io.stdout.write(`${label} rc = ${rc}\n`);
  return rc;
}

export function run(argv, { io = processIo } = {}) {
  const out = (s) => io.stdout.write(s + "\n");
  const err = (s) => io.stderr.write(s + "\n");
  if (argv.length < 3) {
    err("usage: verify-parity <brain-root> <old-engine-dir> <config-name.yml>");
    return 1;
  }
  const [brain, oldEngine, config] = argv;
  const newEngine = path.join(brainSharingHome(), "engine", "current");

  for (const [label, dir] of [["old", oldEngine], ["new", newEngine]]) {
    if (!fs.existsSync(path.join(dir, engineStamp.ENGINE_FILE))) {
      const legacy = fs.existsSync(path.join(dir, engineStamp.LEGACY_PACKAGE_NAME));
      err(
        `verify-parity: no ${engineStamp.ENGINE_FILE} in the ${label} engine dir ${dir}` +
          (legacy ? " (that is a Python engine; compare Python engines with the plugin version that shipped them)" : ""),
      );
      return 1;
    }
  }

  const work = fs.mkdtempSync(path.join(os.tmpdir(), "verify-parity-"));
  const pin = path.join(work, "pinned");
  const oldOut = path.join(work, "old");
  const newOut = path.join(work, "new");
  fs.mkdirSync(oldOut);
  fs.mkdirSync(newOut);
  const git = (...args) => spawnSync("git", ["-C", brain, ...args], { encoding: "utf8" });
  try {
    const added = git("worktree", "add", "--detach", "-q", pin, "HEAD");
    if (added.status !== 0) {
      err(`verify-parity: could not pin the brain with git: ${added.stderr.trim()}`);
      return 1;
    }
    out(`pinned brain source at ${git("rev-parse", "--short", "HEAD").stdout.trim()}`);

    const runOne = (engine, outDir, label) => {
      const r = spawnSync(
        process.execPath,
        [path.join(engine, engineStamp.ENGINE_FILE), "parity-run", brain, config, outDir, pin, label],
        { encoding: "utf8" },
      );
      for (const line of (r.stdout || "").split("\n")) {
        if (line === "" || /^ {2}\+ /i.test(line)) continue;
        out(line);
      }
      if (r.stderr) io.stderr.write(r.stderr);
      return r.status === 0;
    };

    if (!runOne(oldEngine, oldOut, "old")) {
      out("PARITY FAILED: old engine refused");
      return 1;
    }
    if (!runOne(newEngine, newOut, "new")) {
      out("PARITY FAILED: new engine refused");
      return 1;
    }

    const a = tree(oldOut);
    const b = tree(newOut);
    const names = [...new Set([...a.keys(), ...b.keys()])].sort(cmpPath);
    let differ = false;
    for (const n of names) {
      if (!a.has(n)) {
        err(`Only in new: ${n}`);
        differ = true;
      } else if (!b.has(n)) {
        err(`Only in old: ${n}`);
        differ = true;
      } else if (!a.get(n).equals(b.get(n))) {
        err(`Files differ: ${n}`);
        differ = true;
      }
    }
    if (differ) {
      err("PARITY FAILED: projections differ. Do not proceed.");
      return 1;
    }
    out(`PARITY OK: ${config} projections are byte-identical`);
    return 0;
  } finally {
    git("worktree", "remove", "--force", pin);
    fs.rmSync(work, { recursive: true, force: true });
  }
}
