import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { globFiles, GlobError } from "./pyglob.mjs";
import { makeVault, withTmp } from "./testing/helpers.mjs";

const rels = (root, pattern) =>
  globFiles(root, pattern)
    .map((p) => path.relative(root, p).split(path.sep).join("/"))
    .sort();

const TREE = {
  "30 - Resources/Companies/A.md": "a",
  "30 - Resources/Companies/B.md": "b",
  "30 - Resources/Companies/.hidden.md": "h",
  "20 - Projects/Client/Engagement.md": "e",
  "20 - Projects/Client/deep/er/Notes.md": "n",
  "20 - Projects/Client/Proposal - 2026.md": "p",
  "Docs/a.md": "x",
  "Docs/b.txt": "y",
  "top.md": "t",
};

test("star matches within a segment and matches dotfiles", () =>
  withTmp((d) => {
    makeVault(d, TREE);
    assert.deepEqual(rels(d, "30 - Resources/Companies/*.md"), [
      "30 - Resources/Companies/.hidden.md",
      "30 - Resources/Companies/A.md",
      "30 - Resources/Companies/B.md",
    ]);
    assert.deepEqual(rels(d, "*.md"), ["top.md"]);
  }));

test("a double star matches zero or more directories", () =>
  withTmp((d) => {
    makeVault(d, TREE);
    assert.deepEqual(rels(d, "20 - Projects/**/*.md"), [
      "20 - Projects/Client/Engagement.md",
      "20 - Projects/Client/Proposal - 2026.md",
      "20 - Projects/Client/deep/er/Notes.md",
    ]);
    assert.deepEqual(rels(d, "20 - Projects/*/**/*.md").length, 3);
    assert.deepEqual(rels(d, "**/b.txt"), ["Docs/b.txt"]);
    assert.deepEqual(rels(d, "**/top.md"), ["top.md"]);
  }));

test("a trailing double star matches every file below", () =>
  withTmp((d) => {
    makeVault(d, TREE);
    assert.deepEqual(rels(d, "Docs/**"), ["Docs/a.md", "Docs/b.txt"]);
  }));

test("question mark, brackets and negated brackets", () =>
  withTmp((d) => {
    makeVault(d, { "Docs/a1.md": "", "Docs/a2.md": "", "Docs/b1.md": "", "Docs/ab.md": "" });
    assert.deepEqual(rels(d, "Docs/a?.md"), ["Docs/a1.md", "Docs/a2.md", "Docs/ab.md"]);
    assert.deepEqual(rels(d, "Docs/[ab]1.md"), ["Docs/a1.md", "Docs/b1.md"]);
    assert.deepEqual(rels(d, "Docs/[!a]1.md"), ["Docs/b1.md"]);
    assert.deepEqual(rels(d, "Docs/a[0-9].md"), ["Docs/a1.md", "Docs/a2.md"]);
  }));

test("a literal pattern matches one file; a missing one matches nothing", () =>
  withTmp((d) => {
    makeVault(d, TREE);
    assert.deepEqual(rels(d, "Docs/a.md"), ["Docs/a.md"]);
    assert.deepEqual(rels(d, "Docs/zzz.md"), []);
    assert.deepEqual(rels(d, "Nowhere/*.md"), []);
  }));

test("matching is case sensitive on POSIX", { skip: process.platform === "win32" }, () =>
  withTmp((d) => {
    makeVault(d, { "Docs/A.MD": "" });
    assert.deepEqual(rels(d, "Docs/*.md"), []);
    assert.deepEqual(rels(d, "Docs/*.MD"), ["Docs/A.MD"]);
  }));

test("directories are never returned, and a trailing slash returns nothing", () =>
  withTmp((d) => {
    makeVault(d, TREE);
    assert.deepEqual(rels(d, "Docs"), []);
    assert.deepEqual(rels(d, "Docs/"), []);
    assert.deepEqual(rels(d, "*"), ["top.md"]);
  }));

test("dot segments and doubled slashes are dropped, as PurePath parsing does", () =>
  withTmp((d) => {
    makeVault(d, TREE);
    assert.deepEqual(rels(d, "./Docs//a.md"), ["Docs/a.md"]);
  }));

test("refused: empty, absolute, and dot-dot patterns", () =>
  withTmp((d) => {
    assert.throws(() => globFiles(d, ""), GlobError);
    assert.throws(() => globFiles(d, "/etc/*"), GlobError);
    assert.throws(() => globFiles(d, "../*.md"), GlobError);
    assert.throws(() => globFiles(d, "Docs/../*.md"), GlobError);
    assert.throws(() => globFiles(d, 5), GlobError);
  }));

test("a double star does not follow a symlinked directory; a literal segment does", { skip: process.platform === "win32" }, () =>
  withTmp((d) => {
    const vault = path.join(d, "vault");
    const outside = path.join(d, "outside");
    makeVault(vault, { "real/x.md": "x" });
    makeVault(outside, { "y.md": "y" });
    fs.symlinkSync(outside, path.join(vault, "link"), "dir");
    assert.deepEqual(rels(vault, "**/*.md"), ["real/x.md"]);
    assert.deepEqual(rels(vault, "link/*.md"), ["link/y.md"]);
    assert.deepEqual(rels(vault, "*/*.md"), ["link/y.md", "real/x.md"]);
  }));

// Python's answers for a shared tree and a table of patterns (recorded by
// scripts/differential-fixtures.mjs, recomputed against a live interpreter by
// tests/engine-differential.test.mjs).
const RECORDED = JSON.parse(fs.readFileSync(new URL("./testing/glob-expected.json", import.meta.url), "utf8"));

test("agrees with pathlib on a shared tree", { skip: process.platform === "win32" }, () =>
  withTmp((d) => {
    makeVault(d, RECORDED.tree);
    RECORDED.patterns.forEach((p, i) => assert.deepEqual(rels(d, p), RECORDED.expected[i], p));
  }));
