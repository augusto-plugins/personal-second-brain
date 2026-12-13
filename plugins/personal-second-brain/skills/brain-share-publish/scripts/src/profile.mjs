// Compile a thin recipient or topic config into the flat config object that
// publish.mjs consumes.
//
// Pure: config in, object out, no I/O beyond reading the library file. A bug
// here therefore cannot corrupt the publish path.

import fs from "node:fs";
import path from "node:path";
import { safeLoad } from "./yaml.mjs";
import * as walls from "./walls.mjs";
import { pyRepr } from "./walls.mjs";
import { pyTruthy, pyGet, pyList, hasKey, dedupeSorted, sortedStrings } from "./pycompat.mjs";

export const LIBRARY_NAME = "_library.yml";

/** A config named a bundle, pack, relationship, or person that does not exist.
 *  Always fatal: resolving to an empty set would silently publish a smaller or
 *  less redacted slice than intended. */
export class ProfileError extends Error {}

export function loadLibrary(configDir) {
  const p = path.join(String(configDir), LIBRARY_NAME);
  if (!fs.existsSync(p)) throw new ProfileError(`no ${LIBRARY_NAME} in ${configDir}`);
  let data = safeLoad(fs.readFileSync(p, "utf8").replace(/^﻿/, ""));
  if (!pyTruthy(data)) data = {};
  return {
    bundles: pyGet(data, "bundles", {}),
    packs: pyGet(data, "packs", {}),
    clearances: pyGet(data, "clearances", {}),
    self_redact_packs: pyGet(data, "self_redact_packs", []),
    // Glob patterns identifying which included documents are person notes, for
    // composeTopic's group-share refusal (Finding C2). Optional: a brain that
    // never declares this simply cannot be protected by that check.
    person_note_globs: pyGet(data, "person_note_globs", []),
  };
}

const dedupe = dedupeSorted;
const orEmptyObj = (v) => (pyTruthy(v) ? v : {});

export function expandBundles(names, library) {
  const include = [];
  const exclude = [];
  let keep = null;
  for (const name of pyList(names)) {
    if (!hasKey(library.bundles, name)) {
      throw new ProfileError(`unknown bundle ${pyRepr(name)}; known: ${pyRepr(sortedStrings(Object.keys(library.bundles)))}`);
    }
    const b = orEmptyObj(library.bundles[name]);
    include.push(...pyList(pyGet(b, "include", [])));
    exclude.push(...pyList(pyGet(b, "exclude", [])));
    if (pyGet(b, "weekly_reviews_keep") !== null) keep = b.weekly_reviews_keep;
  }
  return { include: dedupe(include), exclude: dedupe(exclude), weekly_reviews_keep: keep };
}

export function expandPacks(names, library) {
  const fields = [];
  const prefixes = [];
  for (const name of pyList(names)) {
    if (!hasKey(library.packs, name)) {
      throw new ProfileError(`unknown pack ${pyRepr(name)}; known: ${pyRepr(sortedStrings(Object.keys(library.packs)))}`);
    }
    const p = orEmptyObj(library.packs[name]);
    fields.push(...pyList(pyGet(p, "frontmatter_fields", [])));
    prefixes.push(...pyList(pyGet(p, "section_prefixes", [])));
  }
  return { frontmatter_fields: dedupe(fields), section_prefixes: dedupe(prefixes) };
}

/** Every field and section a pack strips also becomes a guard pattern, so a
 *  redaction miss aborts the publish instead of shipping. */
function guardPatternsForPacks(packResult) {
  const pats = packResult.frontmatter_fields.map((f) => `^${f}:`);
  pats.push(...packResult.section_prefixes.map((p) => `^## ${p}`));
  return pats;
}

/** Refuse a config whose include glob reaches a walled path.
 *
 *  `pat` is a glob pattern, not a real file path, but the same fragment
 *  matching applies: walls.pathIsWalled does case-insensitive, slash-tolerant
 *  substring matching, so it works here by treating the glob pattern's text as
 *  the haystack. */
function assertNothingWalled(globs, wallFragments) {
  for (const pat of globs) {
    for (const frag of wallFragments) {
      if (walls.pathIsWalled(pat, [frag])) {
        throw new ProfileError(
          `include pattern ${pyRepr(pat)} reaches walled path ${pyRepr(frag)}; ` +
            "walls are enforced in code and cannot be widened by config",
        );
      }
    }
  }
}

// The names one specific vault happens to have given its own private-read
// packs. Kept only as a fallback for brains that already use these names (so
// they behave identically to before self_redact_packs existed); a brain
// declaring its own pack names via _library.yml's self_redact_packs always
// takes priority.
const CONVENTIONAL_SELF_REDACT_PACK_NAMES = ["strip-morale", "strip-augusto-context"];

/** The recipient's own person note, stripped of the owner's private read on
 *  them (morale/sentiment grades, candid relationship assessments, or whatever
 *  else the brain's own self_redact_packs name). An internal recipient may see
 *  the team's grades and assessments on everyone else, but never the owner's
 *  private read on themselves, whatever their tier.
 *
 *  Which packs constitute that private read is brain-specific, so it is never
 *  hardcoded here: a library declares it explicitly via self_redact_packs;
 *  failing that, this falls back to whichever of the conventional pack names
 *  the library actually defines. If a config requests self_redact but neither
 *  path yields a single pack, that is a portability gap in the brain's
 *  library, not a silent no-op: a self-redaction that strips nothing would
 *  deliver the owner's private assessment of a person straight to that
 *  person. */
export function selfRedactFor(config, library) {
  const p = pyGet(config, "self_redact");
  if (!pyTruthy(p)) return null;

  const declared = pyTruthy(library.self_redact_packs) ? library.self_redact_packs : [];
  const packNames = pyTruthy(declared)
    ? declared
    : CONVENTIONAL_SELF_REDACT_PACK_NAMES.filter((name) => hasKey(library.packs, name));

  // The check runs on the *expansion*, not the name list (Finding I1): a
  // library can declare self_redact_packs naming real packs that nonetheless
  // strip zero frontmatter fields and zero sections.
  const own = expandPacks(packNames, library);
  if (own.frontmatter_fields.length === 0 && own.section_prefixes.length === 0) {
    throw new ProfileError(
      "config sets self_redact, but this brain's self-redaction packs " +
        `(${pyRepr(pyList(packNames))}) expand to zero frontmatter fields and zero ` +
        "sections, so self_redact would strip nothing; declare " +
        "self_redact_packs in _library.yml naming packs that actually " +
        "strip the owner's private read on a person (or fix the named " +
        "packs' contents), or self-redaction would silently strip " +
        "nothing",
    );
  }
  return { path: p, frontmatter_fields: own.frontmatter_fields, section_prefixes: own.section_prefixes };
}

/** Which documents a config names, either via named `bundles` (expanded
 *  against the library) or, for a flat config with no bundles/audience, via an
 *  `include`/`exclude` list declared directly on the config (Finding C1).
 *
 *  A flat config still goes through every wall and guard check exactly like a
 *  bundled one; the only thing this changes is where the include/exclude globs
 *  come from. `bundle_globs` is empty for a flat config since there is no
 *  named bundle to report per-bundle counts for. */
function includeExcludeFor(config, library) {
  if (pyTruthy(pyGet(config, "bundles"))) {
    const b = expandBundles(config.bundles, library);
    const bundleGlobs = {};
    for (const name of pyList(config.bundles)) {
      bundleGlobs[name] = pyList(pyGet(orEmptyObj(library.bundles[name]), "include", []));
    }
    return {
      include: b.include,
      exclude: dedupe([...pyList(b.exclude), ...pyList(pyGet(config, "exclude", []))]),
      weekly_reviews_keep: b.weekly_reviews_keep,
      bundle_globs: bundleGlobs,
    };
  }
  return {
    include: dedupe(pyGet(config, "include", [])),
    exclude: dedupe(pyGet(config, "exclude", [])),
    weekly_reviews_keep: pyGet(config, "weekly_reviews_keep"),
    bundle_globs: {},
  };
}

/** Shared body for a recipient and a topic. Takes the wall and pack set
 *  already decided, so a topic can pass the union across its audience without
 *  borrowing some single member's relationship by proxy. */
function composeWith(config, library, wall, packs) {
  if (!pyTruthy(pyGet(config, "output_dir"))) throw new ProfileError("config has no output_dir");

  const base = includeExcludeFor(config, library);
  const include = [...base.include, ...pyList(pyGet(config, "extra_include", []))];
  assertNothingWalled(include, wall.path_fragments);

  const packResult = expandPacks(packs, library);

  const guardPatterns = dedupe([...wall.content_patterns, ...guardPatternsForPacks(packResult)]);

  return {
    output_dir: config.output_dir,
    manifest: pyTruthy(pyGet(config, "manifest")),
    share_name: pyTruthy(pyGet(config, "recipient")) ? config.recipient : pyGet(config, "topic"),
    include: dedupe(include),
    exclude: base.exclude,
    weekly_reviews_keep: base.weekly_reviews_keep,
    bundle_globs: base.bundle_globs,
    redact: {
      frontmatter_fields: packResult.frontmatter_fields,
      section_prefixes: packResult.section_prefixes,
      self_redact: selfRedactFor(config, library),
    },
    guard: {
      forbidden_patterns: guardPatterns,
      forbidden_path_fragments: dedupe(wall.path_fragments),
    },
  };
}

export const SELF_REDACT_REQUIRED_RELATIONSHIPS = new Set(["insider", "assistant", "arms-length"]);

/** Compile a thin recipient config (bundled, or flat with a plain `include`
 *  list) into the flat object publish.mjs consumes.
 *
 *  A `relationship` is mandatory here regardless of config shape (Finding C1):
 *  guessing a trust tier for a config that omits one is exactly the wrong
 *  instinct, so a missing relationship refuses outright rather than defaulting
 *  to whatever looks safest. */
export function compose(config, library, brainWalls) {
  const relationship = pyGet(config, "relationship");
  if (!pyTruthy(relationship)) {
    const who = pyTruthy(pyGet(config, "recipient")) ? config.recipient : pyGet(config, "topic");
    throw new ProfileError(
      `config ${pyRepr(who)} ` +
        "declares no relationship; every config, including a flat one " +
        "with a plain include list, must declare an explicit " +
        "relationship (assistant, insider, arms-length, or " +
        "family-principal) so a trust tier is never guessed",
    );
  }
  let wall;
  let defaultPacks;
  try {
    wall = walls.wallsFor(relationship, brainWalls);
    defaultPacks = walls.packsFor(relationship);
  } catch (e) {
    if (e instanceof walls.WallError) throw new ProfileError(e.message);
    throw e;
  }
  if (SELF_REDACT_REQUIRED_RELATIONSHIPS.has(relationship) && !pyTruthy(pyGet(config, "self_redact"))) {
    throw new ProfileError(
      `recipient ${pyRepr(pyGet(config, "recipient"))} is relationship ${pyRepr(relationship)}; ` +
        "an internal recipient must declare self_redact naming their own person " +
        "note, so the owner's private read on them is never sent to them",
    );
  }
  const packs = hasKey(config, "packs") ? config.packs : defaultPacks;
  return composeWith(config, library, wall, packs);
}

/** The path segments of a glob pattern up to (not including) the first segment
 *  containing a wildcard character. Used only to test whether a bundle's
 *  include glob reaches the same folder as a declared person-note glob; not a
 *  general glob-intersection algorithm. */
function globDirPrefix(pat) {
  const kept = [];
  for (const part of String(pat).split("/")) {
    if (/[*?[\]]/.test(part)) break;
    kept.push(part);
  }
  return kept;
}

/** Two glob patterns overlap when one's fixed (non-wildcard) directory prefix
 *  is a segment-wise prefix of the other's, so "30 - Resources/**\/*.md"
 *  overlaps "30 - Resources/People/*.md" but "30 - Resources/Companies/*.md"
 *  does not. */
function globsShareADirectory(a, b) {
  const pa = globDirPrefix(a);
  const pb = globDirPrefix(b);
  const n = Math.min(pa.length, pb.length);
  for (let i = 0; i < n; i++) if (pa[i] !== pb[i]) return false;
  return true;
}

/** True when any include glob from the named bundles overlaps one of the
 *  library's declared person_note_globs. False (never raises) when the library
 *  declares no person_note_globs at all: that is the documented limitation of
 *  Finding C2's check, not a pass/fail signal. */
function bundlesReachPersonNotes(bundleNames, library) {
  const personGlobs = pyTruthy(library.person_note_globs) ? library.person_note_globs : [];
  if (!pyTruthy(personGlobs)) return false;
  for (const name of pyTruthy(bundleNames) ? pyList(bundleNames) : []) {
    const b = hasKey(library.bundles, name) ? orEmptyObj(library.bundles[name]) : {};
    for (const pat of pyList(pyGet(b, "include", []))) {
      if (pyList(personGlobs).some((pg) => globsShareADirectory(pat, pg))) return true;
    }
  }
  return false;
}

/** Compile a topic config shared with several people.
 *
 *  Redaction and walls are the union of every member's restrictions, so the
 *  folder is exactly as open as its least-cleared reader. Adding a member can
 *  only tighten the result.
 *
 *  Refuses outright when the topic's bundles reach person notes (Finding C2):
 *  a group folder has no mechanism to strip each audience member's own read on
 *  themselves the way a recipient share's self_redact does. This check only
 *  fires when the library declares person_note_globs. */
export function composeTopic(config, library, brainWalls) {
  if (hasKey(config, "packs")) {
    throw new ProfileError(
      "topic config declares packs; a topic's packs are derived from " +
        "the union of its audience's clearances and must not be declared " +
        "directly, or an author can believe something is stripped when " +
        "it is not",
    );
  }

  const audience = pyTruthy(pyGet(config, "audience")) ? config.audience : [];
  if (!pyTruthy(audience)) throw new ProfileError("topic config has an empty audience");

  if (bundlesReachPersonNotes(pyGet(config, "bundles"), library)) {
    throw new ProfileError(
      `topic ${pyRepr(pyGet(config, "topic"))} composes bundles that reach ` +
        `person notes (${pyRepr(library.person_note_globs)}); a group ` +
        "share cannot contain person notes because the engine has no " +
        "way to strip each audience member's own read on themselves out " +
        "of a folder shared with everyone else — use a per-recipient " +
        "share (relationship + self_redact) for anything that includes " +
        "person notes instead",
    );
  }

  const packs = new Set();
  const frags = new Set();
  const pats = new Set();
  for (const person of pyList(audience)) {
    const rel = hasKey(library.clearances, person) ? library.clearances[person] : null;
    if (rel === null) {
      throw new ProfileError(
        `audience member ${pyRepr(person)} has no clearance in _library.yml; ` +
          `known: ${pyRepr(sortedStrings(Object.keys(library.clearances)))}`,
      );
    }
    let wall;
    try {
      wall = walls.wallsFor(rel, brainWalls);
      for (const p of walls.packsFor(rel)) packs.add(p);
    } catch (e) {
      if (e instanceof walls.WallError) throw new ProfileError(e.message);
      throw e;
    }
    for (const f of wall.path_fragments) frags.add(f);
    for (const p of wall.content_patterns) pats.add(p);
  }

  const unionWall = { path_fragments: dedupe(frags), content_patterns: dedupe(pats) };
  return composeWith(config, library, unionWall, sortedStrings(packs));
}

/** Compose every config through the same walled path (Finding C1): a config's
 *  shape (bundled, audience, or a flat include list) only changes where its
 *  include globs come from, never whether brain_walls.py and _library.yml get
 *  loaded and enforced. There is no passthrough. */
export function resolve(config, configDir) {
  const library = loadLibrary(configDir);
  let brainWalls;
  try {
    brainWalls = walls.loadBrainWalls(configDir);
  } catch (e) {
    if (e instanceof walls.WallError) throw new ProfileError(e.message);
    throw e;
  }
  if (pyTruthy(pyGet(config, "audience"))) return composeTopic(config, library, brainWalls);
  return compose(config, library, brainWalls);
}
