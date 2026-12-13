import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { safeLoad, YAMLError } from "./yaml.mjs";

// Documents with the value PyYAML's safe_load gave them (recorded from the
// vendored PyYAML the Python engine shipped). Dates compare as ISO text.
const CORPUS = JSON.parse(fs.readFileSync(new URL("./testing/yaml-corpus.json", import.meta.url), "utf8"));

const plain = (v) =>
  JSON.parse(
    JSON.stringify(v, function (k, x) {
      const raw = this[k]; // JSON.stringify has already turned a Date into text by the time x arrives
      return raw instanceof Date ? raw.toISOString().slice(0, 10) : x;
    }),
  );

CORPUS.forEach(([doc, expected], i) => {
  test(`reads like PyYAML: corpus[${i}]`, () => {
    assert.deepEqual(plain(safeLoad(doc)), expected);
  });
});

test("an empty document is null, as safe_load gives None", () => {
  assert.equal(safeLoad(""), null);
  assert.equal(safeLoad("# only a comment\n"), null);
});

test("invalid YAML raises YAMLError", () => {
  assert.throws(() => safeLoad("a: [unclosed\n"), YAMLError);
  assert.throws(() => safeLoad("a: b: c\n"), YAMLError);
});

test("more than one document raises, as safe_load does", () => {
  assert.throws(() => safeLoad("a: 1\n---\nb: 2\n"), YAMLError);
});

test("an unknown tag raises rather than loading something else", () => {
  assert.throws(() => safeLoad("x: !!python/object:os.system y\n"), YAMLError);
});

test("the last of a duplicate key wins", () => {
  assert.deepEqual(safeLoad("a: 1\na: 2\n"), { a: 2 });
});
