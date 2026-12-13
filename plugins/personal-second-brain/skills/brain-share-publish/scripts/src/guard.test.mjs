import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import * as guard from "./guard.mjs";
import { RegexTranslationError } from "./pyregex.mjs";
import { withTmp } from "./testing/helpers.mjs";

const CONTENT = ["^## Team Health", "^## Client Satisfaction", "client_satisfaction", "^sentiment:"];
const PATHS = ["10 - Areas/Me/Mental Health/", "10 - Areas/Household Finances/"];

const write = (root, rel, text) => {
  const p = path.join(root, ...rel.split("/"));
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, text);
};

test("clean output has no violations", () =>
  withTmp((d) => {
    write(d, "30 - Resources/Companies/Harborline.md", "---\ntype: company\n---\n## Firmographics\nfine\n");
    assert.deepEqual(guard.scanOutputDir(d, CONTENT, PATHS), []);
  }));

test("flags forbidden content", () =>
  withTmp((d) => {
    write(d, "30 - Resources/People/Sam.md", "---\nsentiment: 3\n---\n## Team Health\nleak\n");
    const kinds = guard.scanOutputDir(d, CONTENT, PATHS).map(([, k, det]) => `${k}|${det}`);
    assert.ok(kinds.includes("content|^sentiment:"));
    assert.ok(kinds.includes("content|^## Team Health"));
  }));

test("flags a forbidden path fragment", () =>
  withTmp((d) => {
    write(d, "10 - Areas/Me/Mental Health/log.md", "anything\n");
    assert.ok(guard.scanOutputDir(d, CONTENT, PATHS).some(([, k]) => k === "path"));
  }));

test("a differently cased walled path is caught end to end", () =>
  withTmp((d) => {
    write(d, "10 - Areas/HOUSEHOLD FINANCES/statement.md", "anything\n");
    assert.ok(guard.scanOutputDir(d, CONTENT, PATHS).some(([, k]) => k === "path"));
  }));

test("a non-markdown file in a walled path is caught", () =>
  withTmp((d) => {
    write(d, "10 - Areas/Me/Mental Health/notes.pdf", Buffer.from("%PDF-1.4 binary junk \xff\xd8\xff", "latin1"));
    assert.ok(guard.scanOutputDir(d, CONTENT, PATHS).some(([, k]) => k === "path"));
  }));

test("a binary file in an allowed path does not raise or crash, and is a violation", () =>
  withTmp((d) => {
    write(d, "30 - Resources/Companies/chart.png", Buffer.from(Array.from({ length: 256 }, (_, i) => i)));
    assert.deepEqual(guard.scanOutputDir(d, CONTENT, PATHS), [["30 - Resources/Companies/chart.png", "binary", "not text"]]);
  }));

test("violations come in Path order, then pattern order", () =>
  withTmp((d) => {
    write(d, "a-b/c.md", "client_satisfaction\n");
    write(d, "a/b.md", "client_satisfaction\n");
    assert.deepEqual(
      guard.scanOutputDir(d, ["client_satisfaction"], ["zzz/"]).map(([r]) => r),
      ["a/b.md", "a-b/c.md"],
    );
  }));

test("content is scanned as Python text: CRLF and lone CR read as newlines", () =>
  withTmp((d) => {
    write(d, "x.md", "intro\r\n## Team Health\r\nx\r\n");
    assert.ok(guard.scanOutputDir(d, ["^## Team Health$"], ["zzz/"]).length === 1);
    write(d, "y.md", "intro\r## Team Health\rx");
    assert.ok(guard.scanOutputDir(d, ["^## Team Health$"], ["zzz/"]).some(([r]) => r === "y.md"));
  }));

test("a pattern the translator cannot read stops the scan, even on an empty folder", () =>
  withTmp((d) => {
    assert.throws(() => guard.scanOutputDir(d, ["a*+"], ["zzz/"]), RegexTranslationError);
    write(d, "x.bin", Buffer.from([0xff, 0xfe]));
    assert.throws(() => guard.scanOutputDir(d, ["(?>a)"], ["zzz/"]), RegexTranslationError);
  }));
