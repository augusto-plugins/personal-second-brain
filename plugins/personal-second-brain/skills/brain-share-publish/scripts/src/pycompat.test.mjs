import test from "node:test";
import assert from "node:assert/strict";
import {
  cmpPath,
  cmpStr,
  dedupeSorted,
  isoNow,
  pyDumps,
  pyList,
  pyStrip,
  pyTruthy,
  readTextUniversal,
  sortedStrings,
  UnicodeDecodeError,
} from "./pycompat.mjs";
import { withTmp } from "./testing/helpers.mjs";
import fs from "node:fs";
import path from "node:path";

test("cmpStr orders by code point, not UTF-16 unit", () => {
  // U+10000 (a surrogate pair in JS) sorts AFTER U+FFFF in Python, before it in raw JS.
  assert.ok(cmpStr("\u{10000}", "￿") > 0);
  assert.ok("\u{10000}" < "￿"); // the trap
  assert.deepEqual(sortedStrings(["b", "a", "\u{1F600}", "￮", "A"]), ["A", "a", "b", "￮", "\u{1F600}"]);
});

test("cmpPath compares segment by segment, as Path ordering does", () => {
  // "-" (0x2d) sorts before "/" (0x2f) as a string, but "a" < "a-b" as a segment.
  assert.deepEqual(["a-b/c.md", "a/b.md"].sort(cmpPath), ["a/b.md", "a-b/c.md"]);
  assert.deepEqual(["a/b.md", "a-b/c.md"].sort(), ["a-b/c.md", "a/b.md"]); // the plain-string trap
});

test("pyStrip removes what str.strip removes", () => {
  assert.equal(pyStrip(" \t x　\n"), "x");
  assert.equal(pyStrip("\x1cx\x1f"), "x"); // Python strips the C0 separators; JS trim() does not
  assert.equal(pyStrip("﻿x"), "﻿x"); // the BOM is not whitespace to Python; trim() strips it
  assert.equal(pyStrip("​x"), "​x");
});

test("pyTruthy follows Python", () => {
  for (const v of [null, undefined, false, 0, "", [], {}]) assert.equal(pyTruthy(v), false, String(v));
  for (const v of [true, 1, "0", "false", [0], { a: 1 }]) assert.equal(pyTruthy(v), true, JSON.stringify(v));
});

test("pyList: strings iterate by character, None raises", () => {
  assert.deepEqual(pyList("ab"), ["a", "b"]);
  assert.deepEqual(pyList({ a: 1, b: 2 }), ["a", "b"]);
  assert.throws(() => pyList(null), TypeError);
  assert.throws(() => pyList(5), TypeError);
});

test("dedupeSorted sorts and dedupes, and refuses non-strings", () => {
  assert.deepEqual(dedupeSorted(["b", "a", "b"]), ["a", "b"]);
  assert.throws(() => dedupeSorted(["a", 1]), TypeError);
});

test("readTextUniversal: strict UTF-8, BOM kept, newlines translated", () =>
  withTmp((d) => {
    const f = path.join(d, "x.md");
    fs.writeFileSync(f, Buffer.from("a\r\nb\rc\nd", "utf8"));
    assert.equal(readTextUniversal(f), "a\nb\nc\nd");
    fs.writeFileSync(f, Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from("x")]));
    assert.equal(readTextUniversal(f), "﻿x");
    fs.writeFileSync(f, Buffer.from([0x61, 0xff]));
    assert.throws(() => readTextUniversal(f), UnicodeDecodeError);
  }));

test("isoNow matches Python's isoformat(timespec='seconds') shape", () => {
  assert.match(isoNow(), /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2}$/);
});

// What json.dumps gave for each value and option set (recorded by
// scripts/differential-fixtures.mjs, recomputed against a live interpreter by
// tests/engine-differential.test.mjs).
const RECORDED = JSON.parse(fs.readFileSync(new URL("./testing/dumps-expected.json", import.meta.url), "utf8"));

test("pyDumps matches json.dumps for every option the engine uses", () => {
  assert.ok(RECORDED.length > 40);
  for (const { value, opts, expected } of RECORDED) {
    assert.equal(pyDumps(value, opts), expected, JSON.stringify(opts) + " " + JSON.stringify(value));
  }
});
