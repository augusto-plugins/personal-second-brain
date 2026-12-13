import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import * as tokens from "./tokens.mjs";
import * as profile from "../profile.mjs";
import { safeLoad } from "../yaml.mjs";
import { makeBrain } from "../testing/brain-fixture.mjs";
import { tmpFor } from "../testing/helpers.mjs";

function setup(t) {
  const brain = makeBrain(tmpFor(t));
  const raw = safeLoad(fs.readFileSync(path.join(brain.configs, "sam.yml"), "utf8"));
  const composed = profile.resolve(raw, brain.configs);
  return { brain, composed, digest: () => tokens.previewDigest(brain.vault, composed, "sam.yml") };
}

test("deterministic, 32 hex characters", (t) => {
  const { digest } = setup(t);
  assert.equal(digest(), digest());
  assert.match(digest(), /^[0-9a-f]{32}$/);
});

test("a content edit does not change it", (t) => {
  const { brain, digest } = setup(t);
  const before = digest();
  fs.writeFileSync(path.join(brain.vault, "Docs", "A.md"), "---\nsentiment: 5\n---\nnew body\n");
  assert.equal(digest(), before);
});

test("a new matching file changes it", (t) => {
  const { brain, digest } = setup(t);
  const before = digest();
  fs.writeFileSync(path.join(brain.vault, "Docs", "B.md"), "# B\n");
  assert.notEqual(digest(), before);
});

test("a redaction plan change changes it", (t) => {
  const { composed, digest } = setup(t);
  const before = digest();
  composed.redact.frontmatter_fields = ["sentiment", "extra"];
  assert.notEqual(digest(), before);
});

test("the config name is bound", (t) => {
  const { brain, composed } = setup(t);
  assert.notEqual(
    tokens.previewDigest(brain.vault, composed, "sam.yml"),
    tokens.previewDigest(brain.vault, composed, "other.yml"),
  );
});

test("an output_dir change changes it", (t) => {
  const { composed, digest } = setup(t);
  const before = digest();
  composed.output_dir += "-elsewhere";
  assert.notEqual(digest(), before);
});
