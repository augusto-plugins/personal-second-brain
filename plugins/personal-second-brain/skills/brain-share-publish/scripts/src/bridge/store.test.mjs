import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import * as store from "./store.mjs";
import { BrainConfigError } from "../brain_config.mjs";
import { makeBrain, useDataDir } from "../testing/brain-fixture.mjs";
import { tmpFor } from "../testing/helpers.mjs";

function setup(t) {
  const tmp = tmpFor(t);
  useDataDir(t, tmp);
  return tmp;
}

test("dataDir uses the env var and creates the folder", (t) => {
  setup(t);
  const d = store.dataDir();
  assert.ok(fs.statSync(d).isDirectory());
  assert.ok(d.includes("data"));
});

test("register and default round trip", (t) => {
  const tmp = setup(t);
  const brain = makeBrain(tmp);
  const loaded = store.registerBrain(brain.brain_yml);
  assert.equal(loaded.brain, "Test Brain");
  assert.equal(store.defaultBrainYml(), path.resolve(brain.brain_yml));
});

test("register rejects a non-brain", (t) => {
  const tmp = setup(t);
  assert.throws(() => store.registerBrain(path.join(tmp, "nope.yml")), BrainConfigError);
});

test("no default is null", (t) => {
  setup(t);
  assert.equal(store.defaultBrainYml(), null);
});

test("share state round trips and merges", (t) => {
  setup(t);
  assert.deepEqual(store.shareState("sam.yml"), {});
  store.updateShareState("sam.yml", { last_result: "ok" });
  store.updateShareState("sam.yml", { approved_digest: "abc" });
  const st = store.shareState("sam.yml");
  assert.equal(st.last_result, "ok");
  assert.equal(st.approved_digest, "abc");
});

test("corrupt state degrades to empty", (t) => {
  setup(t);
  fs.writeFileSync(path.join(store.dataDir(), "state-sam.yml.json"), "{nope");
  assert.deepEqual(store.shareState("sam.yml"), {});
  fs.writeFileSync(path.join(store.dataDir(), "state-sam.yml.json"), "[1]");
  assert.deepEqual(store.shareState("sam.yml"), {});
});

test("share states are isolated per share", (t) => {
  setup(t);
  store.updateShareState("sam.yml", { last_result: "ok" });
  store.updateShareState("team.yml", { last_result: "failed" });
  assert.equal(store.shareState("sam.yml").last_result, "ok");
  assert.equal(store.shareState("team.yml").last_result, "failed");
});

test("state files are sorted, indented JSON with a trailing newline, written atomically", (t) => {
  setup(t);
  store.updateShareState("sam.yml", { b: 1, a: null });
  const file = path.join(store.dataDir(), "state-sam.yml.json");
  assert.equal(fs.readFileSync(file, "utf8"), '{\n  "a": null,\n  "b": 1\n}\n');
  assert.ok(!fs.existsSync(file + ".tmp"));
});
