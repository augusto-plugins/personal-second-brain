import os from "node:os";
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import * as profile from "./profile.mjs";
import * as walls from "./walls.mjs";
import { withTmp } from "./testing/helpers.mjs";

const LIBRARY = `
bundles:
  augusto-people:
    include:
      - "30 - Resources/People/*.md"
      - "30 - Resources/Companies/*.md"
  augusto-projects:
    include:
      - "20 - Projects/*/**/*.md"
    exclude:
      - "20 - Projects/CGO Hire/**/*"
  augusto-content:
    include:
      - "40 - Archive/Weekly Reviews/*.md"
    weekly_reviews_keep: 8
packs:
  strip-morale:
    frontmatter_fields: [sentiment, satisfaction]
    section_prefixes: ["Team Health"]
  strip-client-satisfaction:
    frontmatter_fields: [client_satisfaction]
    section_prefixes: ["Client Satisfaction"]
  strip-augusto-context:
    section_prefixes: ["Augusto Context", "C-Level Relationship"]
clearances:
  riley: assistant
  jordan: insider
  lee: insider
`;

const BRAIN_WALLS_BODY = `
PATH_WALLS = ["10 - Areas/Me/Diary/"]
CONTENT_PATTERNS = [r"\\[Wealth\\]"]
HOUSEHOLD_PATH_WALLS = ["10 - Areas/Household Finances/"]
HOUSEHOLD_CONTENT_PATTERNS = [r"\\[Wealth\\]"]
`;

const writeLibrary = (d, text = LIBRARY) => fs.writeFileSync(path.join(d, "_library.yml"), text, "utf8");
const writeWalls = (d) => fs.writeFileSync(path.join(d, "brain_walls.py"), BRAIN_WALLS_BODY, "utf8");
const raises = (fn, re) => assert.throws(fn, (e) => e instanceof profile.ProfileError && (!re || re.test(e.message)));

/** A scratch brain configs dir with library and walls, plus its loaded halves. */
function fixture(t) {
  const d = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "bs-prof-"));
  t.after(() => fs.rmSync(d, { recursive: true, force: true }));
  writeLibrary(d);
  writeWalls(d);
  return { d, lib: profile.loadLibrary(d), bw: walls.loadBrainWalls(d) };
}

test("loadLibrary loads bundles, packs, clearances", () =>
  withTmp((d) => {
    writeLibrary(d);
    const lib = profile.loadLibrary(d);
    assert.ok("augusto-people" in lib.bundles);
    assert.ok("strip-morale" in lib.packs);
    assert.equal(lib.clearances.jordan, "insider");
  }));

test("a missing library raises", () => withTmp((d) => raises(() => profile.loadLibrary(d))));

test("self_redact_packs defaults to an empty list", () =>
  withTmp((d) => {
    writeLibrary(d);
    assert.deepEqual(profile.loadLibrary(d).self_redact_packs, []);
  }));

test("self_redact_packs is read alongside bundles and packs", () =>
  withTmp((d) => {
    writeLibrary(d, LIBRARY + "self_redact_packs: [strip-morale]\n");
    assert.deepEqual(profile.loadLibrary(d).self_redact_packs, ["strip-morale"]);
  }));

test("expandBundles unions includes and excludes", (t) => {
  const { lib } = fixture(t);
  const got = profile.expandBundles(["augusto-people", "augusto-projects"], lib);
  assert.deepEqual([...got.include].sort(), [
    "20 - Projects/*/**/*.md",
    "30 - Resources/Companies/*.md",
    "30 - Resources/People/*.md",
  ]);
  assert.deepEqual(got.exclude, ["20 - Projects/CGO Hire/**/*"]);
});

test("expandBundles carries weekly_reviews_keep", (t) => {
  assert.equal(profile.expandBundles(["augusto-content"], fixture(t).lib).weekly_reviews_keep, 8);
});

test("an unknown bundle raises rather than resolving empty", (t) => {
  const { lib } = fixture(t);
  raises(() => profile.expandBundles(["augusto-nope"], lib));
});

test("expandPacks unions fields and prefixes", (t) => {
  const got = profile.expandPacks(["strip-morale", "strip-client-satisfaction"], fixture(t).lib);
  assert.deepEqual([...got.frontmatter_fields].sort(), ["client_satisfaction", "satisfaction", "sentiment"]);
  assert.deepEqual([...got.section_prefixes].sort(), ["Client Satisfaction", "Team Health"]);
});

test("no packs is empty, not an error", (t) => {
  assert.deepEqual(profile.expandPacks([], fixture(t).lib).frontmatter_fields, []);
});

test("an unknown pack raises", (t) => {
  const { lib } = fixture(t);
  raises(() => profile.expandPacks(["strip-vibes"], lib));
});

// ---- self_redact pack declaration -------------------------------------------

const libWith = (d, text) => {
  writeLibrary(d, text);
  return profile.loadLibrary(d);
};
const CUSTOM =
  "bundles:\n  b: {include: ['x/*.md']}\npacks:\n" +
  "  custom-pack-a: {frontmatter_fields: [mood], section_prefixes: ['Mood Notes']}\n" +
  "  custom-pack-b: {frontmatter_fields: [private_score], section_prefixes: ['Scoring']}\n";

test("explicit self_redact_packs honored", () =>
  withTmp((d) => {
    const lib = libWith(d, CUSTOM + "self_redact_packs: [custom-pack-a, custom-pack-b]\n");
    const got = profile.selfRedactFor({ self_redact: "people/Sam.md" }, lib);
    assert.deepEqual([...got.frontmatter_fields].sort(), ["mood", "private_score"]);
    assert.deepEqual([...got.section_prefixes].sort(), ["Mood Notes", "Scoring"]);
  }));

test("fallback to the conventional names when both exist", () =>
  withTmp((d) => {
    const lib = libWith(
      d,
      "bundles:\n  b: {include: ['x/*.md']}\npacks:\n" +
        "  strip-morale: {frontmatter_fields: [sentiment], section_prefixes: ['Team Health']}\n" +
        "  strip-augusto-context: {section_prefixes: ['Augusto Context', 'C-Level Relationship']}\n",
    );
    const got = profile.selfRedactFor({ self_redact: "people/Sam.md" }, lib);
    assert.deepEqual(got.frontmatter_fields, ["sentiment"]);
    assert.deepEqual([...got.section_prefixes].sort(), ["Augusto Context", "C-Level Relationship", "Team Health"]);
  }));

test("raises when neither declared nor conventional names exist", () =>
  withTmp((d) => {
    const lib = libWith(d, "bundles:\n  b: {include: ['x/*.md']}\npacks: {}\n");
    raises(() => profile.selfRedactFor({ self_redact: "people/Sam.md" }, lib), /self_redact_packs/);
  }));

test("raises when a declared pack expands to nothing", () =>
  withTmp((d) => {
    const lib = libWith(d, "bundles:\n  b: {include: ['x/*.md']}\npacks:\n  private-read: {}\nself_redact_packs: [private-read]\n");
    raises(() => profile.selfRedactFor({ self_redact: "people/Sam.md" }, lib), /zero/);
  }));

test("a declared pack with only fields still counts as something", () =>
  withTmp((d) => {
    const lib = libWith(
      d,
      "bundles:\n  b: {include: ['x/*.md']}\npacks:\n  private-read: {frontmatter_fields: [mood]}\nself_redact_packs: [private-read]\n",
    );
    const got = profile.selfRedactFor({ self_redact: "people/Sam.md" }, lib);
    assert.deepEqual(got.frontmatter_fields, ["mood"]);
    assert.deepEqual(got.section_prefixes, []);
  }));

test("no self_redact requested returns null even with empty packs", () =>
  withTmp((d) => {
    const lib = libWith(d, "bundles:\n  b: {include: ['x/*.md']}\npacks: {}\n");
    assert.equal(profile.selfRedactFor({}, lib), null);
  }));

// ---- compose -----------------------------------------------------------------

const cfg = (kw = {}) => ({
  recipient: "riley",
  relationship: "assistant",
  output_dir: "/tmp/out",
  bundles: ["augusto-people"],
  self_redact: "30 - Resources/People/Riley.md",
  ...kw,
});

test("bundles become include", (t) => {
  const { lib, bw } = fixture(t);
  assert.ok(profile.compose(cfg(), lib, bw).include.includes("30 - Resources/People/*.md"));
});

test("relationship default packs apply when unspecified", (t) => {
  const { lib, bw } = fixture(t);
  const got = profile.compose(cfg(), lib, bw);
  assert.ok(got.redact.frontmatter_fields.includes("sentiment"));
  assert.ok(got.redact.section_prefixes.includes("Team Health"));
});

test("assistant default strips Augusto Context and C-Level Relationship", (t) => {
  const { lib, bw } = fixture(t);
  const got = profile.compose(cfg({ relationship: "assistant" }), lib, bw);
  assert.ok(got.redact.section_prefixes.includes("Augusto Context"));
  assert.ok(got.redact.section_prefixes.includes("C-Level Relationship"));
});

test("insider keeps Augusto Context and C-Level Relationship", (t) => {
  const { lib, bw } = fixture(t);
  const got = profile.compose(cfg({ relationship: "insider", self_redact: "30 - Resources/People/Jordan Reyes.md" }), lib, bw);
  assert.ok(!got.redact.section_prefixes.includes("Augusto Context"));
  assert.ok(!got.redact.section_prefixes.includes("C-Level Relationship"));
});

test("guard patterns include both Augusto Context sections", (t) => {
  const { lib, bw } = fixture(t);
  const got = profile.compose(cfg({ relationship: "assistant" }), lib, bw);
  assert.ok(got.guard.forbidden_patterns.includes("^## Augusto Context"));
  assert.ok(got.guard.forbidden_patterns.includes("^## C-Level Relationship"));
});

test("explicit empty packs overrides the default", (t) => {
  const { lib, bw } = fixture(t);
  assert.deepEqual(profile.compose(cfg({ packs: [] }), lib, bw).redact.frontmatter_fields, []);
});

test("insider is not walled from /Advisory/", (t) => {
  const { lib, bw } = fixture(t);
  assert.ok(!profile.compose(cfg({ relationship: "insider" }), lib, bw).guard.forbidden_path_fragments.includes("/Advisory/"));
});

test("the universal wall is injected with no guard block", (t) => {
  const { lib, bw } = fixture(t);
  const frags = profile.compose(cfg(), lib, bw).guard.forbidden_path_fragments;
  assert.ok(frags.some((f) => f.toLowerCase().includes("mental health")));
  assert.ok(frags.includes("10 - Areas/Me/Diary/"));
});

test("a config cannot include a walled path", (t) => {
  const { lib, bw } = fixture(t);
  raises(() => profile.compose(cfg({ extra_include: ["10 - Areas/Me/Mental Health/**/*.md"] }), lib, bw));
});

test("assistant cannot reach household", (t) => {
  const { lib, bw } = fixture(t);
  assert.ok(profile.compose(cfg(), lib, bw).guard.forbidden_path_fragments.includes("10 - Areas/Household Finances/"));
});

test("family-principal unlocks household but not heuristics", (t) => {
  const { lib, bw } = fixture(t);
  const frags = profile.compose(cfg({ relationship: "family-principal" }), lib, bw).guard.forbidden_path_fragments;
  assert.ok(!frags.includes("10 - Areas/Household Finances/"));
  assert.ok(frags.some((f) => f.toLowerCase().includes("mental health")));
});

test("a stripped field is also guarded, so a redaction miss aborts", (t) => {
  const { lib, bw } = fixture(t);
  assert.ok(profile.compose(cfg(), lib, bw).guard.forbidden_patterns.includes("^sentiment:"));
});

test("an unknown relationship raises", (t) => {
  const { lib, bw } = fixture(t);
  raises(() => profile.compose(cfg({ relationship: "pen-pal" }), lib, bw));
});

test("a missing output_dir raises", (t) => {
  const { lib, bw } = fixture(t);
  const c = cfg();
  delete c.output_dir;
  raises(() => profile.compose(c, lib, bw));
});

test("bundle_globs map requested bundles to their include globs", (t) => {
  const { lib, bw } = fixture(t);
  const got = profile.compose(cfg({ bundles: ["augusto-people", "augusto-projects"] }), lib, bw);
  assert.deepEqual(got.bundle_globs["augusto-people"], ["30 - Resources/People/*.md", "30 - Resources/Companies/*.md"]);
  assert.deepEqual(got.bundle_globs["augusto-projects"], ["20 - Projects/*/**/*.md"]);
  assert.deepEqual(new Set(Object.keys(got.bundle_globs)), new Set(["augusto-people", "augusto-projects"]));
});

test("extra_include reaching a walled path raises, in any case", (t) => {
  const { lib, bw } = fixture(t);
  raises(() => profile.compose(cfg({ extra_include: ["10 - Areas/Me/Mental Health/**/*.md"] }), lib, bw));
  raises(() => profile.compose(cfg({ extra_include: ["10 - AREAS/me/MENTAL HEALTH/**/*.md"] }), lib, bw));
});

test("a glob naming a folder that merely starts with a walled segment does not raise", (t) => {
  const { lib, bw } = fixture(t);
  const got = profile.compose(cfg({ extra_include: ["10 - Areas/Medical Devices Inc/**/*.md"] }), lib, bw);
  assert.ok(got.include.includes("10 - Areas/Medical Devices Inc/**/*.md"));
});

// ---- self_redact required -----------------------------------------------------

test("an internal recipient must declare self_redact", (t) => {
  const { lib, bw } = fixture(t);
  const base = { recipient: "jordan", output_dir: "/tmp/out", bundles: ["augusto-people"] };
  for (const rel of ["insider", "assistant", "arms-length"]) {
    raises(() => profile.compose({ ...base, relationship: rel }, lib, bw));
  }
  profile.compose({ ...base, relationship: "family-principal" }, lib, bw);
  raises(() => profile.compose({ ...base, relationship: "insider" }, lib, bw), /jordan/);
  const got = profile.compose({ ...base, relationship: "insider", self_redact: "30 - Resources/People/Jordan Reyes.md" }, lib, bw);
  assert.equal(got.redact.self_redact.path, "30 - Resources/People/Jordan Reyes.md");
});

test("self_redact names the note and the morale pack", (t) => {
  const { lib, bw } = fixture(t);
  const got = profile.compose(
    { recipient: "jordan", relationship: "insider", output_dir: "/tmp/out", bundles: ["augusto-people"], packs: [], self_redact: "30 - Resources/People/Jordan Reyes.md" },
    lib,
    bw,
  );
  const sr = got.redact.self_redact;
  assert.equal(sr.path, "30 - Resources/People/Jordan Reyes.md");
  assert.ok(sr.frontmatter_fields.includes("sentiment"));
  assert.ok(sr.section_prefixes.includes("Team Health"));
});

test("self_redact also strips Augusto Context and C-Level Relationship, and global stripping stays empty for an insider", (t) => {
  const { lib, bw } = fixture(t);
  const got = profile.compose(
    { recipient: "riley", relationship: "insider", output_dir: "/tmp/out", bundles: ["augusto-people"], packs: [], self_redact: "30 - Resources/People/Riley Morgan.md" },
    lib,
    bw,
  );
  assert.ok(got.redact.self_redact.section_prefixes.includes("Augusto Context"));
  assert.ok(got.redact.self_redact.section_prefixes.includes("C-Level Relationship"));
  assert.deepEqual(got.redact.section_prefixes, []);
});

test("self_redact composes for arms-length without error", (t) => {
  const { lib, bw } = fixture(t);
  const got = profile.compose(
    { recipient: "casey", relationship: "arms-length", output_dir: "/tmp/out", bundles: ["augusto-people"], self_redact: "30 - Resources/People/Casey.md" },
    lib,
    bw,
  );
  assert.ok(got.redact.self_redact.section_prefixes.includes("Augusto Context"));
  assert.ok(got.redact.self_redact.section_prefixes.includes("Team Health"));
});

test("self_redact is absent when not requested (family-principal)", (t) => {
  const { lib, bw } = fixture(t);
  const got = profile.compose(
    { recipient: "hayden", relationship: "family-principal", output_dir: "/tmp/out", bundles: ["augusto-people"] },
    lib,
    bw,
  );
  assert.equal(got.redact.self_redact, null);
});

// ---- topics ---------------------------------------------------------------------

const topic = (audience) => ({ topic: "playbook-x", audience, output_dir: "/tmp/out", bundles: ["augusto-people"] });

test("an all-insider audience strips nothing", (t) => {
  const { lib, bw } = fixture(t);
  assert.deepEqual(profile.composeTopic(topic(["jordan"]), lib, bw).redact.frontmatter_fields, []);
});

test("one arms-length member strips for everyone", (t) => {
  const { lib, bw } = fixture(t);
  lib.clearances.casey = "arms-length";
  assert.ok(profile.composeTopic(topic(["jordan", "casey"]), lib, bw).redact.frontmatter_fields.includes("sentiment"));
});

test("adding a less cleared member never loosens", (t) => {
  const { lib, bw } = fixture(t);
  const tight = profile.composeTopic(topic(["jordan"]), lib, bw);
  lib.clearances.casey = "arms-length";
  const wider = profile.composeTopic(topic(["jordan", "casey"]), lib, bw);
  const subset = (a, b) => a.every((x) => b.includes(x));
  assert.ok(subset(tight.redact.frontmatter_fields, wider.redact.frontmatter_fields));
  assert.ok(subset(tight.guard.forbidden_path_fragments, wider.guard.forbidden_path_fragments));
});

test("walls are unioned across the audience", (t) => {
  const { lib, bw } = fixture(t);
  const frags = profile.composeTopic(topic(["jordan"]), lib, bw).guard.forbidden_path_fragments;
  assert.ok(frags.some((f) => f.toLowerCase().includes("mental health")));
  assert.ok(frags.includes("10 - Areas/Household Finances/"));
});

test("an all-insider audience is not over-restricted", (t) => {
  const { lib, bw } = fixture(t);
  assert.ok(!profile.composeTopic(topic(["jordan", "lee"]), lib, bw).guard.forbidden_path_fragments.includes("/Advisory/"));
});

test("an arms-length member in the audience adds the advisory wall", (t) => {
  const { lib, bw } = fixture(t);
  lib.clearances.casey = "arms-length";
  assert.ok(profile.composeTopic(topic(["jordan", "casey"]), lib, bw).guard.forbidden_path_fragments.includes("/Advisory/"));
});

test("a topic that declares packs raises", (t) => {
  const { lib, bw } = fixture(t);
  raises(() => profile.composeTopic({ ...topic(["jordan"]), packs: ["strip-morale"] }, lib, bw));
  raises(() => profile.composeTopic({ ...topic(["jordan"]), packs: [] }, lib, bw)); // presence, not truthiness
});

test("an unknown audience member raises", (t) => {
  const { lib, bw } = fixture(t);
  raises(() => profile.composeTopic(topic(["nobody"]), lib, bw));
});

test("an empty audience raises", (t) => {
  const { lib, bw } = fixture(t);
  raises(() => profile.composeTopic(topic([]), lib, bw));
});

test("resolve dispatches on audience", (t) => {
  const { d } = fixture(t);
  assert.ok(profile.resolve(topic(["jordan"]), d).include.includes("30 - Resources/People/*.md"));
});

test("resolve compiles a composable config", (t) => {
  const { d } = fixture(t);
  const got = profile.resolve(cfg(), d);
  assert.ok(got.include.includes("30 - Resources/People/*.md"));
  assert.ok(got.guard.forbidden_path_fragments.some((f) => f.toLowerCase().includes("mental health")));
});

// ---- a flat config no longer bypasses walls ---------------------------------------

test("a flat config with a walled include refuses", (t) => {
  const { d } = fixture(t);
  raises(() => profile.resolve({ relationship: "family-principal", output_dir: "/tmp/out", include: ["10 - Areas/Me/Mental Health/**/*.md"] }, d));
});

test("a flat config in a brain with no walls refuses", () =>
  withTmp((d) => {
    writeLibrary(d);
    raises(() => profile.resolve({ relationship: "family-principal", output_dir: "/tmp/out", include: ["30 - Resources/People/*.md"] }, d));
  }));

test("a flat config with a valid relationship gets both wall tiers in the guard", (t) => {
  const { d } = fixture(t);
  const got = profile.resolve(
    { relationship: "insider", output_dir: "/tmp/out", include: ["30 - Resources/People/*.md"], self_redact: "30 - Resources/People/Jordan Reyes.md" },
    d,
  );
  const frags = got.guard.forbidden_path_fragments;
  assert.ok(frags.some((f) => f.toLowerCase().includes("mental health")));
  assert.ok(frags.includes("10 - Areas/Me/Diary/"));
  assert.ok(frags.includes("10 - Areas/Household Finances/"));
  assert.deepEqual(got.include, ["30 - Resources/People/*.md"]);
});

test("a flat config without a relationship refuses with a clear message", (t) => {
  const { d } = fixture(t);
  raises(() => profile.resolve({ output_dir: "/tmp/out", include: ["30 - Resources/People/*.md"] }, d), /relationship/);
});

test("a flat config's exclude and weekly_reviews_keep still work", (t) => {
  const { d } = fixture(t);
  const got = profile.resolve(
    { relationship: "family-principal", output_dir: "/tmp/out", include: ["40 - Archive/Weekly Reviews/*.md"], exclude: ["40 - Archive/Weekly Reviews/2020*.md"], weekly_reviews_keep: 3 },
    d,
  );
  assert.deepEqual(got.exclude, ["40 - Archive/Weekly Reviews/2020*.md"]);
  assert.equal(got.weekly_reviews_keep, 3);
  assert.deepEqual(got.bundle_globs, {});
});

// ---- group shares and person notes -----------------------------------------------------

const PERSON_GLOB_LIBRARY = `
bundles:
  augusto-people:
    include:
      - "30 - Resources/People/*.md"
      - "30 - Resources/Companies/*.md"
  augusto-projects:
    include:
      - "20 - Projects/*/**/*.md"
packs: {}
clearances:
  jordan: insider
  casey: arms-length
person_note_globs:
  - "30 - Resources/People/*.md"
`;

test("a topic whose bundle reaches the person-note glob refuses", () =>
  withTmp((d) => {
    writeLibrary(d, PERSON_GLOB_LIBRARY);
    writeWalls(d);
    const lib = profile.loadLibrary(d);
    const bw = walls.loadBrainWalls(d);
    raises(
      () => profile.composeTopic({ topic: "some-topic", audience: ["jordan"], output_dir: "/tmp/out", bundles: ["augusto-people"] }, lib, bw),
      /person notes/,
    );
    const got = profile.composeTopic({ topic: "some-topic", audience: ["jordan"], output_dir: "/tmp/out", bundles: ["augusto-projects"] }, lib, bw);
    assert.ok(got.include.includes("20 - Projects/*/**/*.md"));
  }));

test("a library with no person_note_globs composes without raising", (t) => {
  const { lib, bw } = fixture(t);
  const got = profile.composeTopic({ topic: "playbook-x", audience: ["jordan"], output_dir: "/tmp/out", bundles: ["augusto-people"] }, lib, bw);
  assert.ok(got.include.includes("30 - Resources/People/*.md"));
});

test("a config's list that holds a non-string cannot be sorted and stops the compose", (t) => {
  const { lib, bw } = fixture(t);
  assert.throws(() => profile.compose(cfg({ extra_include: [5] }), lib, bw), TypeError);
});
