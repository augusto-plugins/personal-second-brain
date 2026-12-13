import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import * as configs from "./configs.mjs";
import { tmpFor } from "../testing/helpers.mjs";

const refuses = (fn, re) => assert.throws(fn, (e) => e instanceof configs.ConfigWriteError && (!re || re.test(e.message)));

test("a recipient config writes", (t) => {
  const d = tmpFor(t);
  const out = configs.writeShareConfig(
    d,
    "sam.yml",
    "recipient: sam\nrelationship: arms-length\nbundles: [docs]\npacks: [strip-morale]\noutput_dir: /tmp/out\n",
  );
  assert.equal(out.kind, "recipient");
  assert.ok(fs.statSync(path.join(d, "sam.yml")).isFile());
});

test("a topic with packs is rejected", (t) => {
  const d = tmpFor(t);
  refuses(
    () => configs.writeShareConfig(d, "platform.yml", "topic: platform\naudience: [sam]\npacks: [strip-morale]\nbundles: [docs]\noutput_dir: /tmp/out\n"),
    /audience union/,
  );
});

test("a topic with an empty packs list is rejected (presence, not truthiness)", (t) => {
  const d = tmpFor(t);
  refuses(() => configs.writeShareConfig(d, "platform.yml", "topic: platform\naudience: [sam]\npacks: []\nbundles: [docs]\noutput_dir: /tmp/out\n"));
});

test("a topic without packs is fine", (t) => {
  const d = tmpFor(t);
  const out = configs.writeShareConfig(d, "platform.yml", "topic: platform\naudience: [sam]\nbundles: [docs]\noutput_dir: /tmp/out\n");
  assert.equal(out.kind, "topic");
});

test("library kind", (t) => {
  assert.equal(configs.writeShareConfig(tmpFor(t), "_library.yml", "bundles: {}\n").kind, "library");
});

test("overwrite needs amend", (t) => {
  const d = tmpFor(t);
  configs.writeShareConfig(d, "sam.yml", "recipient: sam\noutput_dir: /o\n");
  refuses(() => configs.writeShareConfig(d, "sam.yml", "recipient: sam\noutput_dir: /o\n"), /already exists/);
  assert.equal(configs.writeShareConfig(d, "sam.yml", "recipient: sam\noutput_dir: /o\n", true).created, false);
});

test("bad YAML is rejected", (t) => {
  refuses(() => configs.writeShareConfig(tmpFor(t), "x.yml", "a: [unclosed\n"), /not valid YAML/);
});

test("a non-mapping is rejected", (t) => {
  refuses(() => configs.writeShareConfig(tmpFor(t), "x.yml", "- just\n- a list\n"), /mapping/);
});

test("the first run creates the configs directory", (t) => {
  const fresh = path.join(tmpFor(t), ".claude", "shared-brain");
  const out = configs.writeShareConfig(fresh, "_library.yml", "bundles: {}\n");
  assert.equal(out.created, true);
  assert.ok(fs.statSync(path.join(fresh, "_library.yml")).isFile());
});

test("traversal and a wrong extension are rejected", (t) => {
  const d = tmpFor(t);
  for (const bad of ["../x.yml", "x.yaml", ".hidden.yml", "a/b.yml", "a\\b.yml"]) {
    refuses(() => configs.writeShareConfig(d, bad, "a: 1\n"));
  }
});

test("the written file is the text given, byte for byte", (t) => {
  const d = tmpFor(t);
  const text = "recipient: sam # é\r\noutput_dir: /o\r\n";
  configs.writeShareConfig(d, "sam.yml", text);
  assert.equal(fs.readFileSync(path.join(d, "sam.yml"), "utf8"), text);
});
