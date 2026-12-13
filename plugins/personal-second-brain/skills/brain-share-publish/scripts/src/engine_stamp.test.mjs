import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import * as es from "./engine_stamp.mjs";
import { withTmp } from "./testing/helpers.mjs";

/** A minimal engine tree shaped like install-engine's output. */
function makeEngine(root, { engine = "export const x = 1;\n", extra = {} } = {}) {
  fs.mkdirSync(root, { recursive: true });
  fs.writeFileSync(path.join(root, es.ENGINE_FILE), engine, "utf8");
  for (const [name, text] of Object.entries(extra)) {
    const p = path.join(root, name);
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, text, "utf8");
  }
  return root;
}

test("the bundled engine file is the payload", () =>
  withTmp((d) => {
    makeEngine(d);
    assert.deepEqual(es.payloadFiles(d).map(([rel]) => rel), ["brain-share.mjs"]);
  }));

test("nothing else in the folder is payload: stamp, notes, tests, caches", () =>
  withTmp((d) => {
    makeEngine(d, {
      extra: {
        "engine-stamp.json": "{}",
        "notes.md": "hi",
        "src/publish.mjs": "x",
        "src/publish.test.mjs": "y",
        "node_modules/yaml/index.js": "z",
        "publish-brain": "#!/usr/bin/env bash\n",
        "shared_brain/module": "an old engine",
      },
    });
    assert.deepEqual(es.payloadFiles(d).map(([rel]) => rel), ["brain-share.mjs"]);
  }));

test("a folder with no engine file has no payload", () =>
  withTmp((d) => assert.deepEqual(es.payloadFiles(d), [])));

test("identical trees hash identically", () =>
  withTmp((a) =>
    withTmp((b) => {
      makeEngine(a);
      makeEngine(b);
      assert.equal(es.payloadDigest(a), es.payloadDigest(b));
    }),
  ));

test("editing the engine changes the digest", () =>
  withTmp((a) =>
    withTmp((b) => {
      makeEngine(a, { engine: "x = 1\n" });
      makeEngine(b, { engine: "x = 2\n" });
      assert.notEqual(es.payloadDigest(a), es.payloadDigest(b));
    }),
  ));

test("the digest is sha256 over path, NUL, bytes, NUL, so name and content cannot blur", () =>
  withTmp((d) => {
    makeEngine(d, { engine: "abc" });
    const h = crypto.createHash("sha256");
    h.update(Buffer.from("brain-share.mjs\0abc\0"));
    assert.equal(es.payloadDigest(d), h.digest("hex"));
  }));

test("a test-only or notes-only change does not change the digest", () =>
  withTmp((a) =>
    withTmp((b) => {
      makeEngine(a, { extra: { "src/x.test.mjs": "assert 1" } });
      makeEngine(b, { extra: { "src/x.test.mjs": "assert 2", "README.md": "changed" } });
      assert.equal(es.payloadDigest(a), es.payloadDigest(b));
    }),
  ));

test("nothing vendored reads as not_installed", () =>
  withTmp((plugin) =>
    withTmp((home) => {
      makeEngine(plugin);
      const result = es.compare(plugin, path.join(home, "absent"));
      assert.equal(result.status, "not_installed");
      assert.equal(result.vendored_digest, null);
    }),
  ));

test("a directory without the engine file reads as not_installed", () =>
  withTmp((plugin) =>
    withTmp((vendored) => {
      makeEngine(plugin);
      assert.equal(es.compare(plugin, vendored).status, "not_installed");
    }),
  ));

test("a vendored Python engine reads as legacy_python, not not_installed", () =>
  withTmp((plugin) =>
    withTmp((vendored) => {
      makeEngine(plugin);
      fs.mkdirSync(path.join(vendored, "shared_brain"));
      fs.writeFileSync(path.join(vendored, "shared_brain", "module"), "x = 1\n");
      fs.writeFileSync(path.join(vendored, "publish-brain"), "#!/usr/bin/env bash\n");
      const result = es.compare(plugin, vendored);
      assert.equal(result.status, "legacy_python");
      assert.equal(result.vendored_digest, null);
    }),
  ));

test("a matching payload reads as current", () =>
  withTmp((plugin) =>
    withTmp((vendored) => {
      makeEngine(plugin);
      makeEngine(vendored);
      assert.equal(es.compare(plugin, vendored).status, "current");
    }),
  ));

test("a differing payload reads as stale", () =>
  withTmp((plugin) =>
    withTmp((vendored) => {
      makeEngine(plugin, { engine: "new\n" });
      makeEngine(vendored, { engine: "old\n" });
      assert.equal(es.compare(plugin, vendored).status, "stale");
    }),
  ));

test("an edit made directly to the vendored copy reads as stale (the files win over the stamp)", () =>
  withTmp((plugin) =>
    withTmp((vendored) => {
      makeEngine(plugin);
      makeEngine(vendored);
      es.writeStamp(vendored, es.buildStamp(vendored, "1.0.0"));
      fs.writeFileSync(path.join(vendored, es.ENGINE_FILE), "hand edited\n");
      assert.equal(es.compare(plugin, vendored).status, "stale");
    }),
  ));

test("a version difference alone does not read as stale", () =>
  withTmp((plugin) =>
    withTmp((vendored) => {
      makeEngine(plugin);
      makeEngine(vendored);
      es.writeStamp(vendored, es.buildStamp(vendored, "1.3.2"));
      const result = es.compare(plugin, vendored);
      assert.equal(result.status, "current");
      assert.equal(result.stamp.engine_version, "1.3.2");
    }),
  ));

test("a missing stamp still yields a verdict", () =>
  withTmp((plugin) =>
    withTmp((vendored) => {
      makeEngine(plugin);
      makeEngine(vendored);
      const result = es.compare(plugin, vendored);
      assert.equal(result.status, "current");
      assert.equal(result.stamp, null);
    }),
  ));

test("a corrupt stamp still yields a verdict", () =>
  withTmp((plugin) =>
    withTmp((vendored) => {
      makeEngine(plugin);
      makeEngine(vendored);
      fs.writeFileSync(path.join(vendored, es.STAMP_NAME), "{not json");
      const result = es.compare(plugin, vendored);
      assert.equal(result.status, "current");
      assert.equal(result.stamp, null);
    }),
  ));

test("a stamp round trips", () =>
  withTmp((d) => {
    makeEngine(d);
    const stamp = es.buildStamp(d, "1.5.0", "/plugins/x", "2026-08-02T00:00:00Z");
    es.writeStamp(d, stamp);
    assert.deepEqual(es.readStamp(d), stamp);
  }));

test("a stamp records the payload it was built from", () =>
  withTmp((d) => {
    makeEngine(d);
    const stamp = es.buildStamp(d, "1.5.0");
    assert.equal(stamp.payload_sha256, es.payloadDigest(d));
    assert.equal(stamp.digest_version, es.DIGEST_VERSION);
  }));

test("the stamp file is sorted, indented JSON with a trailing newline", () =>
  withTmp((d) => {
    makeEngine(d);
    const file = es.writeStamp(d, es.buildStamp(d, "1.5.0", "/src", "t"));
    const text = fs.readFileSync(file, "utf8");
    assert.ok(text.endsWith("}\n"));
    assert.deepEqual(Object.keys(JSON.parse(text)), ["digest_version", "engine_version", "installed_at", "installed_from", "payload_sha256"]);
    assert.ok(text.startsWith('{\n  "digest_version": 1,'));
  }));

test("an absent stamp reads as null", () => withTmp((d) => assert.equal(es.readStamp(d), null)));

test("the stamp file itself is not payload", () =>
  withTmp((d) => {
    makeEngine(d);
    const before = es.payloadDigest(d);
    es.writeStamp(d, es.buildStamp(d, "1.5.0"));
    assert.equal(es.payloadDigest(d), before);
  }));
