// publish-brain, check-engine, install-engine and verify-parity, run as the
// skills run them: as subcommands of the bundled file.

import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { BUNDLE, MANIFEST } from "../testing/plugin-paths.mjs";
import { makeBrain } from "../testing/brain-fixture.mjs";
import { tmpFor } from "../testing/helpers.mjs";

function cli(args, { cwd, home, env = {} } = {}) {
  const r = spawnSync(process.execPath, [BUNDLE, ...args], {
    cwd,
    encoding: "utf8",
    env: { ...process.env, ...(home ? { BRAIN_SHARING_HOME: home } : {}), ...env },
  });
  return { status: r.status, out: r.stdout, err: r.stderr };
}

// ---- publish-brain ---------------------------------------------------------------

test("publish-brain --help prints the usage the step-0 probe expects, and exits 0", () => {
  const r = cli(["publish-brain", "--help"]);
  assert.equal(r.status, 0);
  assert.equal(
    r.out,
    "Usage: publish-brain [--dry-run] [--config <name>.yml] [--brain <path to brain.yml>]\n\n" +
      "Publishes a redacted projection for one recipient or topic, using the\n" +
      "vendored engine. With no --config, brain.yml's default_config decides.\n\n" +
      "Run check-engine (from the plugin) to see whether this vendored copy is\n" +
      "still the engine the plugin ships.\n",
  );
  assert.equal(cli(["publish-brain", "-h"]).out, r.out);
});

test("publish-brain: an unknown argument exits 1", () => {
  const r = cli(["publish-brain", "--frob"]);
  assert.equal(r.status, 1);
  assert.equal(r.err, "publish-brain: unknown argument '--frob'\n");
});

test("publish-brain: outside a brain it says so and exits 1", (t) => {
  const r = cli(["publish-brain"], { cwd: tmpFor(t) });
  assert.equal(r.status, 1);
  assert.match(r.err, /no \.claude[\\/]brain\.yml found at or above/);
});

test("publish-brain: a dry run from inside the brain, with the provenance line", (t) => {
  const tmp = tmpFor(t);
  const brain = makeBrain(tmp);
  const r = cli(["publish-brain", "--dry-run"], { cwd: path.join(brain.vault, "Docs") });
  assert.equal(r.status, 0, r.err);
  const lines = r.out.split("\n");
  assert.match(lines[0], /^\[brain-share\] engine dist \(\d+d old, payload [0-9a-f]{12}\), brain 'Test_Brain', node /);
  assert.ok(lines[0].endsWith(process.execPath));
  assert.equal(lines[1], "[dry-run] 2 files would publish; 2 redacted.");
  assert.ok(lines.includes("  + Docs/A.md (redacted)"));
  assert.deepEqual(fs.readdirSync(brain.out), []);
});

test("publish-brain: a real publish with --brain and --config, then default_config", (t) => {
  const tmp = tmpFor(t);
  const brain = makeBrain(tmp);
  const a = cli(["publish-brain", "--brain", brain.brain_yml, "--config", "sam"]);
  assert.equal(a.status, 0, a.err);
  assert.match(a.out, /Published 2 files to /);
  assert.ok(fs.existsSync(path.join(brain.out, "Docs", "A.md")));
  fs.rmSync(brain.out, { recursive: true });
  const b = cli(["publish-brain", "--brain", brain.brain_yml]);
  assert.equal(b.status, 0, b.err);
  assert.ok(fs.existsSync(path.join(brain.out, "Docs", "A.md")));
});

test("publish-brain: no --config and no default_config", (t) => {
  const brain = makeBrain(tmpFor(t));
  fs.writeFileSync(brain.brain_yml, 'brain: "Test Brain"\nroot: "."\nconfigs: ".claude/shared-brain"\n');
  const r = cli(["publish-brain", "--brain", brain.brain_yml]);
  assert.equal(r.status, 1);
  assert.equal(
    r.err,
    `publish-brain: no --config given and no default_config in ${brain.brain_yml}.\n  Either pass --config <name>.yml or add default_config to brain.yml.\n`,
  );
});

test("publish-brain: a config that does not exist", (t) => {
  const brain = makeBrain(tmpFor(t));
  const r = cli(["publish-brain", "--brain", brain.brain_yml, "--config", "nobody.yml"]);
  assert.equal(r.status, 1);
  assert.equal(r.err, `publish-brain: no config at ${path.join(brain.configs, "nobody.yml")}\n`);
});

test("publish-brain: a guard failure exits 1 and says so on stderr", (t) => {
  const brain = makeBrain(tmpFor(t));
  fs.writeFileSync(path.join(brain.vault, "Docs", "Leak.md"), "[secret]\n");
  const r = cli(["publish-brain", "--brain", brain.brain_yml]);
  assert.equal(r.status, 1);
  assert.match(r.err, /GUARD FAILED - nothing published\. Violations:\n {2}content: Docs\/Leak\.md :: \\\[secret\\\]\n/);
  assert.deepEqual(fs.readdirSync(brain.out), []);
});

test("publish-brain: a walls file that holds code stops the publish with REFUSING and the line", (t) => {
  const brain = makeBrain(tmpFor(t));
  fs.writeFileSync(path.join(brain.configs, "brain_walls.py"), 'import os\nPATH_WALLS = ["Private/"]\n');
  const r = cli(["publish-brain", "--brain", brain.brain_yml]);
  assert.equal(r.status, 1);
  assert.match(r.err, /REFUSING TO PUBLISH: .*brain_walls[.]py:1:/);
  assert.deepEqual(fs.readdirSync(brain.out), []);
});

test("publish-brain: a brain path with spaces and non-ASCII characters", (t) => {
  const tmp = path.join(tmpFor(t), "My Brain é");
  fs.mkdirSync(tmp);
  const brain = makeBrain(tmp);
  const r = cli(["publish-brain", "--brain", brain.brain_yml]);
  assert.equal(r.status, 0, r.err);
});

test("the internal publish entry takes the engine's own flags and exits 2 on a usage error", () => {
  assert.equal(cli(["publish"]).status, 2);
});

// ---- install-engine and check-engine ------------------------------------------------

test("install-engine vendors the bundle with a stamp, check-engine reads CURRENT, and a second install replaces current", (t) => {
  const home = path.join(tmpFor(t), "bs");
  const first = cli(["install-engine"], { home });
  assert.equal(first.status, 0, first.err);
  const base = path.join(home, "engine");
  const dest = path.join(base, MANIFEST.version);
  assert.ok(fs.existsSync(path.join(dest, "brain-share.mjs")));
  assert.deepEqual(fs.readdirSync(dest).sort(), ["brain-share.mjs", "engine-stamp.json"]);
  const stamp = JSON.parse(fs.readFileSync(path.join(dest, "engine-stamp.json"), "utf8"));
  assert.equal(stamp.engine_version, MANIFEST.version);
  assert.match(first.out, new RegExp(`^Vendored engine ${MANIFEST.version.replace(/\./g, "\\.")} to `));
  assert.match(first.out, /payload [0-9a-f]{12}\n/);
  assert.match(first.out, /Next: point your launcher at it, for example\n {2}node ".*brain-share\.mjs" publish-brain/);

  const second = cli(["install-engine"], { home }); // a second install must replace current, not nest inside it
  assert.equal(second.status, 0, second.err);
  assert.ok(!fs.existsSync(path.join(base, "current", "current")));
  assert.ok(fs.existsSync(path.join(base, "current", "brain-share.mjs")));

  const check = cli(["check-engine"], { home });
  assert.equal(check.status, 0, check.err);
  assert.match(check.out, new RegExp(`^CURRENT: vendored engine ${MANIFEST.version.replace(/\./g, "\\.")} is the payload this plugin ships\n {2}payload {3}[0-9a-f]{12}\n {2}installed \\d{4}-`));

  // the vendored copy runs on its own, and names itself in its provenance line
  const vendored = path.join(base, "current", "brain-share.mjs");
  const help = spawnSync(process.execPath, [vendored, "publish-brain", "--help"], { encoding: "utf8" });
  assert.equal(help.status, 0);
  const brain = makeBrain(tmpFor(t));
  const run = spawnSync(process.execPath, [vendored, "publish-brain", "--brain", brain.brain_yml, "--dry-run"], { encoding: "utf8" });
  assert.equal(run.status, 0, run.stderr);
  assert.match(run.stdout.split("\n")[0], new RegExp(`engine ${MANIFEST.version.replace(/\./g, "\\.")} \\(`));
});

test("check-engine --json gives the sorted, indented result", (t) => {
  const home = path.join(tmpFor(t), "bs");
  cli(["install-engine"], { home });
  const r = cli(["check-engine", "--json"], { home });
  assert.equal(r.status, 0);
  const parsed = JSON.parse(r.out);
  assert.deepEqual(Object.keys(parsed), ["plugin_digest", "stamp", "status", "vendored_digest"]);
  assert.equal(parsed.status, "current");
  assert.equal(parsed.plugin_digest, parsed.vendored_digest);
  assert.ok(r.out.startsWith('{\n  "plugin_digest": "'));
});

test("check-engine: nothing installed exits 2", (t) => {
  const home = path.join(tmpFor(t), "bs");
  const r = cli(["check-engine"], { home });
  assert.equal(r.status, 2);
  assert.match(r.out, /^NOT INSTALLED: nothing vendored at /);
});

test("check-engine: an edited vendored copy is STALE and exits 1", (t) => {
  const home = path.join(tmpFor(t), "bs");
  cli(["install-engine"], { home });
  fs.appendFileSync(path.join(home, "engine", "current", "brain-share.mjs"), "\n// hand edit\n");
  const r = cli(["check-engine"], { home });
  assert.equal(r.status, 1);
  assert.match(r.out, /^STALE: vendored engine .* is NOT the payload this plugin ships\n {2}vendored {2}[0-9a-f]{12} {2}\(installed .*\)\n {2}plugin {4}[0-9a-f]{12}\n {2}Re-run install-engine\./);
});

test("check-engine: a vendored Python engine says so, how to update, and exits 1; install-engine replaces it", (t) => {
  const home = path.join(tmpFor(t), "bs");
  const legacy = path.join(home, "engine", "1.9.0");
  fs.mkdirSync(path.join(legacy, "shared_brain"), { recursive: true });
  fs.writeFileSync(path.join(legacy, "publish-brain"), "#!/usr/bin/env bash\n");
  fs.writeFileSync(path.join(legacy, "shared_brain", "module"), "x = 1\n");
  fs.symlinkSync(legacy, path.join(home, "engine", "current"), "dir");
  const r = cli(["check-engine"], { home });
  assert.equal(r.status, 1);
  assert.match(r.out, /^OLD PYTHON ENGINE: /);
  assert.match(r.out, /Run install-engine to replace it/);
  assert.match(r.out, /node <engine home>\/engine\/current\/brain-share\.mjs publish-brain/);
  assert.equal(JSON.parse(cli(["check-engine", "--json"], { home }).out).status, "legacy_python");

  const inst = cli(["install-engine"], { home });
  assert.equal(inst.status, 0, inst.err);
  assert.match(inst.out, /The Python launcher that was in current\/ \(publish-brain\) is gone/);
  assert.equal(cli(["check-engine"], { home }).status, 0);
  assert.ok(fs.existsSync(path.join(legacy, "publish-brain")), "the old version folder is left where it was");
});

test("check-engine and install-engine reject an unknown argument", () => {
  assert.equal(cli(["check-engine", "--bogus"]).status, 1);
  assert.equal(cli(["install-engine", "--bogus"]).status, 1);
  assert.match(cli(["check-engine", "--help"]).out, /Usage: check-engine \[--json\]/);
});

// ---- verify-parity -----------------------------------------------------------------

function gitBrain(t) {
  const tmp = tmpFor(t);
  const brain = makeBrain(tmp);
  const run = (...a) => spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t.invalid", "-c", "commit.gpgsign=false", ...a], { cwd: brain.vault, encoding: "utf8" });
  run("init", "-q");
  run("add", "-A");
  const c = run("commit", "-q", "-m", "fixture");
  assert.equal(c.status, 0, c.stderr);
  return brain;
}

test("verify-parity: two copies of the same engine give byte-identical projections", (t) => {
  const home = path.join(tmpFor(t), "bs");
  cli(["install-engine"], { home });
  const brain = gitBrain(t);
  const oldEngine = path.dirname(BUNDLE); // the plugin's own dist folder stands in for an older copy
  const r = cli(["verify-parity", brain.vault, oldEngine, "sam.yml"], { home });
  assert.equal(r.status, 0, r.out + r.err);
  assert.match(
    r.out,
    /^pinned brain source at [0-9a-f]+\nPublished 2 files to .*\nold rc = 0\nPublished 2 files to .*\nnew rc = 0\nPARITY OK: sam\.yml projections are byte-identical\n$/,
  );
  assert.ok(!/ {2}\+ /.test(r.out), "the per-file lines are filtered out, as before");
});

test("verify-parity: engines that differ fail, and the message says so", (t) => {
  const home = path.join(tmpFor(t), "bs");
  cli(["install-engine"], { home });
  const brain = gitBrain(t);
  // an "old" engine that writes one extra newline into every note
  const old = path.join(tmpFor(t), "old");
  fs.mkdirSync(old);
  const src = fs.readFileSync(BUNDLE, "utf8");
  const edited = src.replace("writeUtf8(dst, red);", 'writeUtf8(dst, red + "\\n");');
  assert.notEqual(edited, src);
  fs.writeFileSync(path.join(old, "brain-share.mjs"), edited);
  const r = cli(["verify-parity", brain.vault, old, "sam.yml"], { home });
  assert.equal(r.status, 1);
  assert.match(r.err, /Files differ: Docs\/A\.md\nFiles differ: Docs\/Sam\.md\nPARITY FAILED: projections differ\. Do not proceed\.\n/);

  // and an old engine whose publish refuses is reported as refused
  const refusing = path.join(tmpFor(t), "refusing");
  fs.mkdirSync(refusing);
  fs.writeFileSync(path.join(refusing, "brain-share.mjs"), src.replace("const fieldset = new Set(fields);", "const fieldset = new Set([]);"));
  const r2 = cli(["verify-parity", brain.vault, refusing, "sam.yml"], { home });
  assert.equal(r2.status, 1);
  assert.match(r2.out, /PARITY FAILED: old engine refused/);
});

test("verify-parity: a Python engine dir as the old side is explained, not run", (t) => {
  const home = path.join(tmpFor(t), "bs");
  cli(["install-engine"], { home });
  const old = path.join(tmpFor(t), "pyengine");
  fs.mkdirSync(path.join(old, "shared_brain"), { recursive: true });
  const brain = gitBrain(t);
  const r = cli(["verify-parity", brain.vault, old, "sam.yml"], { home });
  assert.equal(r.status, 1);
  assert.match(r.err, /that is a Python engine/);
});

test("verify-parity: wrong arguments print the usage", () => {
  const r = cli(["verify-parity"]);
  assert.equal(r.status, 1);
  assert.match(r.err, /usage: verify-parity <brain-root> <old-engine-dir> <config-name\.yml>/);
});
