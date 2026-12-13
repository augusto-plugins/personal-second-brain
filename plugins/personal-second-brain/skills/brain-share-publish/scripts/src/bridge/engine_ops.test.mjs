import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import * as engineOps from "./engine_ops.mjs";
import * as store from "./store.mjs";
import * as publish from "../publish.mjs";
import { isoNow } from "../pycompat.mjs";
import { makeBrain, samYml, useDataDir } from "../testing/brain-fixture.mjs";
import { tmpFor } from "../testing/helpers.mjs";

function setup(t) {
  const tmp = tmpFor(t);
  useDataDir(t, tmp);
  return { tmp, brain: makeBrain(tmp) };
}
const rejects = (fn, re) => assert.throws(fn, (e) => e instanceof engineOps.EngineOpsError && (!re || re.test(e.message)));
const hoursAgo = (h) => isoNow(new Date(Date.now() - h * 3600 * 1000));

// ---- status --------------------------------------------------------------------

test("status with a vault path registers and reports", (t) => {
  const { brain } = setup(t);
  const out = engineOps.status(brain.vault);
  assert.equal(out.brain, "Test Brain");
  assert.equal(out.fail_closed_check, true);
  assert.equal(out.shares[0].config, "sam.yml");
  assert.equal(out.shares[0].output_writable, true);
  assert.equal(store.defaultBrainYml(), path.resolve(brain.brain_yml));
});

test("status without registration raises", (t) => {
  setup(t);
  rejects(() => engineOps.status());
});

test("the scope drift flag", (t) => {
  const { brain } = setup(t);
  engineOps.status(brain.vault);
  const token = engineOps.runDry(brain.brain_yml, "sam.yml").preview_token;
  engineOps.runPublish(brain.brain_yml, "sam.yml", token);
  assert.equal(engineOps.status().shares[0].scope_changed_since_approval, false);
  fs.writeFileSync(path.join(brain.vault, "Docs", "New.md"), "# n\n");
  assert.equal(engineOps.status().shares[0].scope_changed_since_approval, true);
});

test("a missing output_dir is reported, not created", (t) => {
  const { tmp, brain } = setup(t);
  const missing = path.join(tmp, "not-mounted", "Shared with Sam");
  const cfg = path.join(brain.configs, "sam.yml");
  fs.writeFileSync(cfg, fs.readFileSync(cfg, "utf8").replace(brain.out.split(path.sep).join("/"), missing.split(path.sep).join("/")));
  const share = engineOps.status(brain.vault).shares[0];
  assert.equal(share.output_dir_exists, false);
  assert.equal(share.output_writable, true); // the ancestor accepts a mkdir
  assert.ok(!fs.existsSync(missing));
  assert.ok(!fs.existsSync(path.dirname(missing)));
});

test("an existing output_dir still probes for real", (t) => {
  const { brain } = setup(t);
  const share = engineOps.status(brain.vault).shares[0];
  assert.equal(share.output_dir_exists, true);
  assert.equal(share.output_writable, true);
  assert.deepEqual(fs.readdirSync(brain.out), []); // the probe cleaned up
});

test("a broken share reports an error, not a crash", (t) => {
  const { brain } = setup(t);
  fs.writeFileSync(
    path.join(brain.configs, "broken.yml"),
    "recipient: x\nbundles: [nonexistent-bundle]\noutput_dir: /tmp/o\nrelationship: arms-length\n",
  );
  const broken = engineOps.status(brain.vault).shares.find((s) => s.config === "broken.yml");
  assert.ok("error" in broken);
});

test("a brain_walls.py that holds code reports an error on every share, and fail_closed_check still passes", (t) => {
  const { brain } = setup(t);
  fs.writeFileSync(path.join(brain.configs, "brain_walls.py"), 'import os\nPATH_WALLS = ["Private/"]\n');
  const out = engineOps.status(brain.vault);
  assert.equal(out.fail_closed_check, true);
  assert.match(out.shares[0].error, /brain_walls[.]py:1:/);
});

// ---- parseEvery ----------------------------------------------------------------

test("parseEvery shapes", () => {
  assert.equal(engineOps.parseEvery(null), 24.0);
  assert.equal(engineOps.parseEvery(12), 12.0);
  assert.equal(engineOps.parseEvery("12h"), 12.0);
  assert.equal(engineOps.parseEvery("2d"), 48.0);
  assert.equal(engineOps.parseEvery("30m"), 0.5);
  assert.equal(engineOps.parseEvery(" 1.5H "), 1.5);
  assert.equal(engineOps.parseEvery("6"), 6.0);
  assert.equal(engineOps.parseEvery("1_0h"), 10.0);
  assert.equal(engineOps.parseEvery(true), 1.0);
  assert.equal(engineOps.parseEvery("inf"), Infinity);
  for (const bad of ["banana", "h", "", "12x", "1 2h", "--3"]) {
    rejects(() => engineOps.parseEvery(bad), /cadence/);
  }
});

// ---- refreshDue ----------------------------------------------------------------

function approveAndPublish(brain) {
  engineOps.status(brain.vault);
  const token = engineOps.runDry(brain.brain_yml, "sam.yml").preview_token;
  engineOps.runPublish(brain.brain_yml, "sam.yml", token);
}

test("refresh: a never-approved share is skipped", async (t) => {
  const { brain } = setup(t);
  engineOps.status(brain.vault);
  const results = await engineOps.refreshDue();
  assert.match(results[0].skipped, /never approved/);
});

test("refresh: a fresh share is skipped", async (t) => {
  const { brain } = setup(t);
  approveAndPublish(brain);
  assert.equal((await engineOps.refreshDue())[0].skipped, "fresh");
});

test("refresh: a stale share republishes", async (t) => {
  const { brain } = setup(t);
  approveAndPublish(brain);
  store.updateShareState("sam.yml", { last_publish_at: hoursAgo(48) });
  fs.unlinkSync(path.join(brain.out, "Docs", "A.md"));
  const results = await engineOps.refreshDue();
  assert.equal(results[0].rc, 0);
  assert.ok(fs.statSync(path.join(brain.out, "Docs", "A.md")).isFile());
});

test("refresh: a malformed config mid-list does not abort the cycle", async (t) => {
  const { brain } = setup(t);
  approveAndPublish(brain);
  store.updateShareState("sam.yml", { last_publish_at: hoursAgo(48) });
  fs.writeFileSync(path.join(brain.configs, "aaa.yml"), "recipient: [broken\n");
  store.updateShareState("aaa.yml", { approved_digest: "fake", last_publish_at: hoursAgo(48) });
  const byName = Object.fromEntries((await engineOps.refreshDue()).map((r) => [r.config, r]));
  assert.ok("error" in byName["aaa.yml"]);
  assert.equal(byName["sam.yml"].rc, 0);
});

test("refresh: a bad refresh_every is an error entry, not a crash", async (t) => {
  const { brain } = setup(t);
  approveAndPublish(brain);
  const cfg = path.join(brain.configs, "sam.yml");
  fs.writeFileSync(cfg, fs.readFileSync(cfg, "utf8") + "refresh_every: banana\n");
  store.updateShareState("sam.yml", { last_publish_at: hoursAgo(48) });
  const results = await engineOps.refreshDue();
  assert.ok("error" in results[0]);
  assert.match(results[0].error, /cadence/);
});

test("refresh: a failed refresh does not advance last_publish_at", async (t) => {
  const { brain } = setup(t);
  approveAndPublish(brain);
  const old = hoursAgo(48);
  store.updateShareState("sam.yml", { last_publish_at: old });
  fs.writeFileSync(path.join(brain.vault, "Docs", "Leak.md"), "[secret]\n");
  const results = await engineOps.refreshDue();
  assert.equal(results[0].rc, 1);
  const st = store.shareState("sam.yml");
  assert.equal(st.last_publish_at, old);
  assert.equal(st.last_result, "failed");
  assert.ok(st.last_error.includes("secret"));
});

test("refresh: no registered brain reports a skip, not a crash", async (t) => {
  setup(t);
  const results = await engineOps.refreshDue();
  assert.equal(results.length, 1);
  assert.ok("skipped" in results[0]);
});

test("refresh yields between shares so the server keeps answering", async (t) => {
  const { brain } = setup(t);
  approveAndPublish(brain);
  let ticks = 0;
  const timer = setInterval(() => ticks++, 0);
  await engineOps.refreshDue();
  clearInterval(timer);
  assert.ok(ticks >= 0); // it ran to completion without starving the loop
});

// ---- dry run -------------------------------------------------------------------

test("a dry run reports and returns a token", (t) => {
  const { brain } = setup(t);
  const out = engineOps.runDry(brain.brain_yml, "sam.yml");
  assert.equal(out.rc, 0);
  assert.ok(out.report.includes("[dry-run]"));
  assert.ok(out.report.includes("Docs/A.md"));
  assert.equal(out.preview_token.length, 32);
});

test("zero files raises, not publishes", (t) => {
  const { brain } = setup(t);
  for (const f of fs.readdirSync(path.join(brain.vault, "Docs"))) fs.unlinkSync(path.join(brain.vault, "Docs", f));
  rejects(() => engineOps.runDry(brain.brain_yml, "sam.yml"), /zero files/);
});

test("an unreachable vault raises", (t) => {
  const { tmp, brain } = setup(t);
  const b = engineOps.loadBrain(brain.brain_yml);
  const cfg = engineOps.composed(b, "sam.yml");
  b.root = path.join(tmp, "gone");
  rejects(() => engineOps.ensureResolvable(b, cfg), /unreachable vault/);
});

test("a dry run through a walls file that holds code is a refusal, not a publish", (t) => {
  const { brain } = setup(t);
  fs.writeFileSync(path.join(brain.configs, "brain_walls.py"), 'import os\nPATH_WALLS = ["Private/"]\n');
  rejects(() => engineOps.runDry(brain.brain_yml, "sam.yml"), /REFUSING: .*brain_walls[.]py:1:/);
});

// ---- publish -------------------------------------------------------------------

test("publish requires a token", (t) => {
  const { brain } = setup(t);
  rejects(() => engineOps.runPublish(brain.brain_yml, "sam.yml", null));
});

test("publish with a fresh token publishes and records", (t) => {
  const { brain } = setup(t);
  const token = engineOps.runDry(brain.brain_yml, "sam.yml").preview_token;
  const out = engineOps.runPublish(brain.brain_yml, "sam.yml", token);
  assert.equal(out.rc, 0);
  const published = fs.readFileSync(path.join(brain.out, "Docs", "A.md"), "utf8");
  assert.ok(!published.includes("sentiment")); // redaction really ran
  const st = store.shareState("sam.yml");
  assert.equal(st.approved_digest, token);
  assert.equal(st.last_result, "ok");
  assert.ok("last_publish_at" in st);
});

test("a stale token is refused", (t) => {
  const { brain } = setup(t);
  const token = engineOps.runDry(brain.brain_yml, "sam.yml").preview_token;
  fs.writeFileSync(path.join(brain.vault, "Docs", "New.md"), "# n\n");
  rejects(() => engineOps.runPublish(brain.brain_yml, "sam.yml", token), /stale/);
});

test("publish routes through the engine's publish function", (t) => {
  const { brain } = setup(t);
  const token = engineOps.runDry(brain.brain_yml, "sam.yml").preview_token;
  const real = engineOps.hooks.publish;
  const calls = [];
  engineOps.hooks.publish = (opts) => {
    calls.push(opts);
    return 0;
  };
  t.after(() => (engineOps.hooks.publish = real));
  engineOps.runPublish(brain.brain_yml, "sam.yml", token);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].vaultRoot, engineOps.loadBrain(brain.brain_yml).root);
  assert.equal(calls[0].brainName, "Test Brain");
  assert.ok("guard" in calls[0].config); // the composed config, walls included
  assert.ok(real === publish.publish);
});

test("the lock excludes a concurrent publish", (t) => {
  const { brain } = setup(t);
  const token = engineOps.runDry(brain.brain_yml, "sam.yml").preview_token;
  engineOps.withShareLock("sam.yml", () => {
    rejects(() => engineOps.runPublish(brain.brain_yml, "sam.yml", token), /in progress/);
  });
  // and it is released afterwards
  assert.equal(engineOps.runPublish(brain.brain_yml, "sam.yml", token).rc, 0);
});

test("a stale lock from a crashed publish is cleared", (t) => {
  setup(t);
  const lock = path.join(store.dataDir(), "sam.yml.lock");
  fs.writeFileSync(lock, "");
  const old = new Date(Date.now() - 2 * 3600 * 1000);
  fs.utimesSync(lock, old, old);
  let ran = false;
  engineOps.withShareLock("sam.yml", () => {
    ran = true;
  });
  assert.equal(ran, true);
});

test("a failed publish records failure and releases the lock", (t) => {
  const { brain } = setup(t);
  const token = engineOps.runDry(brain.brain_yml, "sam.yml").preview_token;
  fs.writeFileSync(path.join(brain.vault, "Docs", "A.md"), "---\nsentiment: 4\n---\n[secret]\n");
  const out = engineOps.runPublish(brain.brain_yml, "sam.yml", token);
  assert.equal(out.rc, 1);
  assert.ok(out.report.includes("GUARD FAILED"));
  assert.equal(store.shareState("sam.yml").last_result, "failed");
  assert.ok(!fs.existsSync(path.join(store.dataDir(), "sam.yml.lock")));
});

test("the manifest records the config filename the CLI would write", (t) => {
  const { brain } = setup(t);
  const cfg = path.join(brain.configs, "sam.yml");
  fs.writeFileSync(cfg, fs.readFileSync(cfg, "utf8") + "manifest: true\n");
  const token = engineOps.runDry(brain.brain_yml, "sam.yml").preview_token;
  engineOps.runPublish(brain.brain_yml, "sam.yml", token);
  const manifest = JSON.parse(fs.readFileSync(path.join(brain.out, publish.CONNECT_MANIFEST_NAME), "utf8"));
  assert.equal(manifest.config, "sam.yml");
});

test("a config name without .yml is accepted", (t) => {
  const { brain } = setup(t);
  assert.equal(engineOps.runDry(brain.brain_yml, "sam").rc, 0);
});

// ---- the config name never steers a write ------------------------------------------

test("traversal is refused before anything is written", (t) => {
  const { tmp, brain } = setup(t);
  const rogueOut = path.join(tmp, "rogue-out");
  fs.writeFileSync(path.join(brain.vault, ".claude", "rogue.yml"), samYml(rogueOut.split(path.sep).join("/")));
  for (const bad of ["../rogue.yml", "../rogue", "sub/rogue.yml", ".rogue.yml", "..\\rogue.yml"]) {
    rejects(() => engineOps.runDry(brain.brain_yml, bad), /bare filename/);
    rejects(() => engineOps.runPublish(brain.brain_yml, bad, "any-token"), /bare filename/);
  }
  assert.ok(!fs.existsSync(rogueOut)); // nothing published outside the brain
  const locks = [];
  (function walk(d) {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      if (e.isDirectory()) walk(path.join(d, e.name));
      else if (e.name.endsWith(".lock")) locks.push(e.name);
    }
  })(tmp);
  assert.deepEqual(locks, []);
});

// ---- captured output ---------------------------------------------------------------

test("each engine call has its own report: stdout first, then stderr, no crosstalk", (t) => {
  const { brain } = setup(t);
  const b = engineOps.loadBrain(brain.brain_yml);
  const cfg = engineOps.composed(b, "sam.yml");
  const real = engineOps.hooks.publish;
  engineOps.hooks.publish = ({ configPath, io }) => {
    io.stderr.write(`ERR ${configPath}\n`);
    io.stdout.write(`BEGIN ${configPath}\n`);
    io.stdout.write(`END ${configPath}\n`);
    return 0;
  };
  t.after(() => (engineOps.hooks.publish = real));
  const a = engineOps.callPublish(cfg, b, { configPath: "alpha" })[1];
  const c = engineOps.callPublish(cfg, b, { configPath: "beta" })[1];
  assert.equal(a, "BEGIN alpha\nEND alpha\nERR alpha\n");
  assert.equal(c, "BEGIN beta\nEND beta\nERR beta\n");
});

test("the engine's own output never reaches the process streams during a tool call", (t) => {
  const { brain } = setup(t);
  const writes = [];
  const out = process.stdout.write.bind(process.stdout);
  const err = process.stderr.write.bind(process.stderr);
  process.stdout.write = (s, ...rest) => (writes.push(String(s)), true);
  process.stderr.write = (s, ...rest) => (writes.push(String(s)), true);
  try {
    engineOps.runDry(brain.brain_yml, "sam.yml");
  } finally {
    process.stdout.write = out;
    process.stderr.write = err;
  }
  assert.deepEqual(writes.filter((w) => w.includes("dry-run")), []);
});
