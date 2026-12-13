import test from "node:test";
import assert from "node:assert/strict";
import { compileGuardPattern, translate, RegexTranslationError } from "./pyregex.mjs";
import fs from "node:fs";

const search = (pattern, text) => compileGuardPattern(pattern).test(text);

// Every pattern the shipped heuristics and the docs hold (pack-derived guard
// patterns "^field:" and "^## prefix", the fixtures' walls, the setup guide's
// examples), plus a table of the constructs a hand-written wall might use, each
// run over a table of texts. The answers are what Python's re.search with
// re.MULTILINE gave (recorded by scripts/differential-fixtures.mjs, recomputed
// against a live interpreter by tests/engine-differential.test.mjs).
const MATRIX = JSON.parse(fs.readFileSync(new URL("./testing/regex-matrix.json", import.meta.url), "utf8"));

test("every shipped pattern and construct matches Python's re.search (MULTILINE) on every text", () => {
  let compared = 0;
  MATRIX.patterns.forEach((p, i) => {
    const expected = MATRIX.expected[i];
    if (expected === null) return; // not a pattern Python accepts: nothing to be equal to
    let compiled;
    try {
      compiled = compileGuardPattern(p);
    } catch (e) {
      assert.fail(`Python accepts ${JSON.stringify(p)} but the translator refused it: ${e.message}`);
    }
    MATRIX.texts.forEach((t, j) => {
      assert.equal(compiled.test(t), expected[j], `${JSON.stringify(p)} on ${JSON.stringify(t)}`);
      compared++;
    });
  });
  assert.ok(compared > 3000, `compared ${compared} pairs`);
  // and the table is not secretly all rejected patterns
  assert.ok(MATRIX.expected.filter((x) => x !== null).length > MATRIX.patterns.length * 0.9);
});

const SHIPPED_PREFIX = ["^sentiment:", "^## Team Health", "\\[Wealth\\]", "\\[Private\\]", "HELOC", "client_satisfaction"];
test("the shipped patterns all translate", () => {
  for (const p of SHIPPED_PREFIX) assert.doesNotThrow(() => compileGuardPattern(p), p);
});

test("a pattern is searched with MULTILINE semantics: ^ and $ are line anchors", () => {
  assert.equal(search("^## Team Health", "intro\n## Team Health\nx"), true);
  assert.equal(search("^## Team Health", "x ## Team Health"), false);
  assert.equal(search("done$", "done\nmore"), true);
  assert.equal(search("^b", "a\nb"), true);
});

test("only \\n is a line break, as in Python: \\r and U+2028 are not", () => {
  assert.equal(search("a$", "a\rb"), false);
  assert.equal(search("^b", "a\rb"), false);
  assert.equal(search("a$", "a b"), false);
  assert.equal(search("a.b", "a\rb"), true);
  assert.equal(search("a.b", "a b"), true);
  assert.equal(search("a.b", "a\nb"), false);
  assert.equal(search("(?s)a.b", "a\nb"), true);
});

test("\\w \\d \\s \\b are Unicode-aware like Python 3 str patterns", () => {
  assert.equal(search("^\\w+$", "café"), true);
  assert.equal(search("^\\d+$", "٣٤"), true);
  assert.equal(search("^\\s$", " "), true);
  assert.equal(search("^\\s$", "\x1c"), true);
  assert.equal(search("^\\s$", "﻿"), false);
  assert.equal(search("\\bcaf\\b", "café"), false);
});

test("\\A and \\Z anchor the whole string, not the line", () => {
  assert.equal(search("\\Aa", "x\na"), false);
  assert.equal(search("a\\Z", "a\nb"), false);
  assert.equal(search("a\\Z", "b\na"), true);
});

test("without MULTILINE, $ also matches before a final newline", () => {
  const { source, flags } = translate("a$", { multiline: false });
  const re = new RegExp(source, flags);
  assert.equal(re.test("a\n"), true);
  assert.equal(re.test("a\n\n"), false);
  assert.equal(re.test("a\nb"), false);
});

test("inline flags at the start become flags; (?x) strips whitespace and comments", () => {
  assert.equal(translate("(?i)abc", { multiline: true }).flags, "ui");
  assert.equal(search("(?x) a b # c\n c", "abc"), true);
  assert.equal(search("(?x)a\\ b", "a b"), true);
  assert.equal(search("(?x)[ ]b", " b"), true);
});

test("named groups and back-references are translated", () => {
  assert.equal(translate("(?P<n>a)(?P=n)", { multiline: true }).source, "(?<n>a)\\k<n>");
  assert.equal(search("(?P<n>a)(?P=n)", "aa"), true);
});

const REFUSED = {
  "possessive star": "a*+",
  "possessive plus": "a++",
  "possessive question": "a?+",
  "possessive braces": "a{1,2}+",
  "atomic group": "(?>a+)b",
  "conditional group": "(a)?(?(1)b|c)",
  "a comment group": "a(?#note)b",
  "a scoped flag": "(?i:a)b",
  "a negated scoped flag": "a(?-i:b)",
  "a flag in the middle": "a(?i)b",
  "the ASCII flag": "(?a)\\w",
  "the locale flag": "(?L)a",
  "the unicode flag": "(?u)a",
  "a named character": "\\N{BULLET}",
  "\\W inside a class": "[\\W]",
  "\\S inside a class": "[\\S]",
  "a unicode property": "\\p{L}",
  "an unknown letter escape": "\\q",
  "\\e": "\\e",
  "\\G": "\\G",
  "\\k": "\\k<n>",
  "a multi-digit back-reference": "(a)\\12",
  "a bad hex escape": "\\x4",
  "a bad unicode escape": "\\u12",
  "a bad long unicode escape": "\\U00110000",
  "a trailing backslash": "abc\\",
  "an unterminated class": "[abc",
  "a lookbehind that is a named group": "(?<n>a)",
  "an unknown group": "(?z)a",
  "a bad group name": "(?P<1a>x)",
  "an unterminated escape": "\\",
};
for (const [what, pattern] of Object.entries(REFUSED)) {
  test(`fail closed: ${what}`, () => {
    assert.throws(() => translate(pattern, { multiline: true }), RegexTranslationError);
  });
}

test("the refusal quotes the pattern", () => {
  assert.throws(() => translate("a*+", { multiline: true }), (e) => e.message.includes('"a*+"'));
});

test("a non-string pattern is refused", () => {
  assert.throws(() => translate(5), RegexTranslationError);
});

test("zero-width patterns never match inside an astral character (a V8 quirk Python does not share)", () => {
  assert.equal(search("^\\s*$", "a \u{1F600}"), false);
  assert.equal(search("^\\s*$", "\u{1F600}"), false);
  assert.equal(search("^$", "x \u{10400} y"), false);
  assert.equal(search("^\\s*$", "a \u{1F600}\n\nb"), true); // a real blank line still matches
  assert.equal(search("\\u{1F600}".replace("\\u{1F600}", "\u{1F600}") + "$", "hi \u{1F600}\nx"), true);
});
