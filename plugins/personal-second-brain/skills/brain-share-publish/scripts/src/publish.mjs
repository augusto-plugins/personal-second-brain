// Publish a redacted projection of the vault for one recipient.
//
// Default-deny: only files matched by the config `include` globs are read;
// `exclude` globs are removed; the result is redacted, guarded, and synced into
// the recipient's shared folder.

import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { globFiles } from "./pyglob.mjs";
import { safeLoad } from "./yaml.mjs";
import * as redact from "./redact.mjs";
import * as guard from "./guard.mjs";
import * as profile from "./profile.mjs";
import { pyRepr } from "./walls.mjs";
import {
  cmpPath,
  cmpStr,
  isoNow,
  pyDumps,
  pyGet,
  pyList,
  pyTruthy,
  readTextUniversal,
  sortedStrings,
  writeUtf8,
} from "./pycompat.mjs";

// Paths the pipeline owns in the output folder, so a refresh can remove its own
// stale files without touching anything the recipient added. Without this the
// publish would rmtree the folder and silently destroy their work.
export const MANIFEST_NAME = ".shared-brain-manifest.json";

export const README_NAME = "README-READ-ONLY.md";

// Recipient-facing manifest (brain-connect schema v1). Distinct from
// MANIFEST_NAME above, which is sync_projection's private bookkeeping and
// carries no stability promise. This one is a versioned contract read by the
// brain-connect skill; schema changes are additive-only within a
// schema_version. Both generated files are written into staging BEFORE the
// guard scan, so everything reaching the shared folder is still scanned.
export const CONNECT_MANIFEST_NAME = "brain-connect-manifest.json";
export const CONNECT_INDEX_NAME = "_index.md";

/** The default sink for the engine's diagnostics: the process streams. */
export const processIo = {
  stdout: { write: (s) => process.stdout.write(s) },
  stderr: { write: (s) => process.stderr.write(s) },
};

/** A sink that collects what the engine prints, stdout and stderr apart. */
export function captureIo() {
  const out = [];
  const err = [];
  return {
    stdout: { write: (s) => out.push(s) },
    stderr: { write: (s) => err.push(s) },
    out: () => out.join(""),
    err: () => err.join(""),
  };
}

const toPosix = (p) => p.split(path.sep).join("/");

/** str(Path(p)): collapse separators and "." parts, drop a trailing slash. */
export function pyPathStr(p) {
  const s = String(p);
  const win = path.sep === "\\";
  const norm = win ? s.replace(/\\/g, "/") : s;
  const lead = norm.startsWith("/") ? "/" : "";
  const parts = norm.split("/").filter((x) => x !== "" && x !== ".");
  let joined = lead + parts.join("/");
  if (joined === "") joined = ".";
  return win ? joined.replace(/\//g, "\\") : joined;
}

/** Normalize the vault root to an absolute path without resolving symlinks, so
 *  relative paths are stable and the `.` default works. */
export function vaultPath(vaultRoot) {
  return path.resolve(String(vaultRoot));
}

function globSet(vault, patterns) {
  const found = new Set();
  for (const pat of pyList(patterns)) {
    for (const f of globFiles(vault, pat)) found.add(f);
  }
  return found;
}

const relOf = (vault, abs) => toPosix(path.relative(vault, abs));

const TEXT_PROBE_BYTES = 8192;

/** True when a file is not text: a NUL byte in its first 8 KB, or bytes that are
 *  not valid UTF-8 (the guard's own test, applied to the whole file so a note
 *  that fails to decode late is skipped here instead of crashing the build). */
export function isNotText(file) {
  const buf = fs.readFileSync(file);
  if (buf.subarray(0, TEXT_PROBE_BYTES).includes(0)) return true;
  try {
    new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(buf);
    return false;
  } catch {
    return true;
  }
}

/** The first path component under the vault that is a link (a symlink, or a
 *  Windows junction, which lstat reports as a link), as a vault-relative posix
 *  path; null when the file is reached without crossing one. */
function firstLink(vault, rel) {
  const parts = rel.split("/");
  let cur = vault;
  for (let i = 0; i < parts.length; i++) {
    cur = path.join(cur, parts[i]);
    try {
      if (fs.lstatSync(cur).isSymbolicLink()) return parts.slice(0, i + 1).join("/");
    } catch {
      return null;
    }
  }
  return null;
}

/** What a config resolves to: `files` is what publishes, in Python's Path
 *  ordering; `links` lists the links the globs reached (never followed, never
 *  published); `notText` lists files left out because they are not text. */
export function resolveAll(vaultRoot, config) {
  const vault = vaultPath(vaultRoot);
  const included = globSet(vault, pyGet(config, "include", []));
  const excluded = globSet(vault, pyGet(config, "exclude", []));
  let files = [...included].filter((f) => !excluded.has(f));
  const links = new Set();
  const notText = [];
  files = files.filter((f) => {
    const rel = relOf(vault, f);
    const l = firstLink(vault, rel);
    if (l !== null) {
      links.add(l);
      return false;
    }
    let bad;
    try {
      bad = isNotText(f);
    } catch {
      bad = false; // unreadable: the build stops on it, as before
    }
    if (bad) notText.push(rel);
    return !bad;
  });
  const keep = pyGet(config, "weekly_reviews_keep");
  if (keep !== null) {
    let n = keep;
    if (typeof n === "boolean") n = Number(n);
    if (typeof n !== "number" || !Number.isInteger(n)) {
      throw new TypeError("weekly_reviews_keep must be a whole number");
    }
    const wr = files
      .filter((p) => toPosix(p).includes("40 - Archive/Weekly Reviews/"))
      .sort((a, b) => cmpStr(path.basename(b), path.basename(a)));
    const drop = new Set(wr.slice(n));
    files = files.filter((f) => !drop.has(f));
  }
  return {
    files: files.map((f) => relOf(vault, f)).sort(cmpPath),
    links: [...links].sort(cmpPath),
    notText: notText.sort(cmpPath),
  };
}

/** The files a config resolves to, as relative posix paths, in Python's Path
 *  ordering. Links and non-text files are left out (see resolveAll). */
export function resolveFiles(vaultRoot, config) {
  return resolveAll(vaultRoot, config).files;
}

/** The "Skipped" report a dry run and a publish print: empty when nothing was
 *  skipped, so a vault without links or binary files prints exactly what it
 *  always did. */
export function skippedLines({ links, notText }) {
  const out = [];
  if (links.length) {
    out.push(`Skipped: links (${links.length})`);
    for (const p of links) out.push(`  - ${p}`);
  }
  if (notText.length) {
    out.push(`Skipped: not text (${notText.length})`);
    for (const p of notText) out.push(`  - ${p}`);
  }
  return out;
}

/** rel posix path -> sorted names of bundles whose globs matched it. A file can
 *  be reached by more than one bundle, so this is a list, never a scalar. Flat
 *  configs (no bundle_globs) yield empty lists. */
export function bundleMembership(vaultRoot, config, files) {
  const vault = vaultPath(vaultRoot);
  const perBundle = {};
  const globs = pyGet(config, "bundle_globs", {}) || {};
  for (const name of Object.keys(globs)) {
    perBundle[name] = new Set([...globSet(vault, globs[name])].map((f) => relOf(vault, f)));
  }
  const out = {};
  for (const rel of files) {
    out[rel] = sortedStrings(Object.keys(perBundle).filter((n) => perBundle[n].has(rel)));
  }
  return out;
}

/** The recipient-facing manifest. Hashes are computed over the staged
 *  (redacted) files: what the recipient actually receives, never the source.
 *
 *  `files` is the caller's already-resolved file list, not re-resolved here:
 *  re-resolving the live vault a second time opens a race window between the
 *  two reads, so every caller must resolve once and pass the same set through. */
export function buildConnectManifest(vaultRoot, config, staging, files, { changed, brainName, configName, publishedAt }) {
  const membership = bundleMembership(vaultRoot, config, files);
  const entries = [];
  for (const rel of files) {
    const staged = path.join(staging, ...rel.split("/"));
    const digest = crypto.createHash("sha256").update(fs.readFileSync(staged)).digest("hex");
    entries.push({
      path: rel,
      bundles: membership[rel] ?? [],
      redacted: changed.has(rel),
      sha256: digest,
    });
  }
  const r = pyGet(config, "redact", {});
  return {
    schema_version: 1,
    brain: brainName,
    config: configName,
    recipient: pyGet(config, "share_name"),
    published_at: publishedAt,
    files: entries,
    redaction_summary: {
      frontmatter_fields_stripped: [...pyList(pyGet(r, "frontmatter_fields", []))],
      sections_stripped: [...pyList(pyGet(r, "section_prefixes", [])), ...pyList(pyGet(r, "sections", []))],
    },
  };
}

/** Human-readable shadow of the manifest, generated from the same data. A
 *  recipient opening the folder in Obsidian or Drive reads this first. */
export function connectIndexText(manifest) {
  const lines = ["# What this folder contains", ""];
  const brain = pyGet(manifest, "brain");
  const vaultPhrase = pyTruthy(brain) ? `the "${brain}" vault` : "the sender";
  lines.push(`Published from ${vaultPhrase} on ${pyGet(manifest, "published_at", "an unrecorded date")}.`);
  lines.push("");
  const byBundle = new Map();
  for (const e of manifest.files) {
    const key = e.bundles.length ? e.bundles.join(", ") : "(unbundled)";
    if (!byBundle.has(key)) byBundle.set(key, []);
    byBundle.get(key).push(e.path);
  }
  for (const key of sortedStrings(byBundle.keys())) {
    lines.push(`## ${key}`);
    lines.push("");
    for (const p of sortedStrings(byBundle.get(key))) lines.push(`- ${p}`);
    lines.push("");
  }
  const rs = pyGet(manifest, "redaction_summary", {});
  const stripped = [
    ...pyList(pyGet(rs, "frontmatter_fields_stripped", [])),
    ...pyList(pyGet(rs, "sections_stripped", [])),
  ];
  if (stripped.length) {
    lines.push("## What is removed before publishing");
    lines.push("");
    lines.push(
      "Some content is deliberately stripped from every note in this " +
        "share before it is published: " +
        sortedStrings(new Set(stripped)).join(", ") +
        ".",
    );
    lines.push("");
  }
  lines.push(`The machine-readable version of this list is \`${CONNECT_MANIFEST_NAME}\`.`);
  lines.push("");
  return lines.join("\n");
}

/** The generated-folder notice, parameterized by the brain's own name (Finding
 *  I7) instead of hardcoding one person's name: every brain this engine serves
 *  would otherwise ship every recipient a notice naming someone else's owner.
 *  `brainName` is whatever brain.yml's `brain:` key says; when it is not
 *  available this falls back to generic phrasing that names no one. */
export function readmeText(brainName) {
  const vaultPhrase = pyTruthy(brainName) ? `the "${brainName}" vault` : "this vault";
  return `# This folder is generated

These notes are published automatically from ${vaultPhrase} and refreshed on
a schedule. The vault is the source of truth.

- **Edits to these files will be overwritten** on the next refresh.
- **Files you add are kept.** The refresh only manages the files it published.
- Some content is deliberately removed before publishing, so a note here may be
  shorter than the original.

To change something in a published note, contact the vault's owner.
`;
}

export function loadConfig(file) {
  return safeLoad(fs.readFileSync(file, "utf8").replace(/^﻿/, ""));
}

/** Files each named bundle actually contributes to the projection. A zero means
 *  a glob went stale, usually because a vault folder moved. Counted against the
 *  resolved set, so excludes are respected and these numbers always agree with
 *  what publishes. */
export function bundleCounts(vaultRoot, config) {
  const vault = vaultPath(vaultRoot);
  const resolved = new Set(resolveFiles(vault, config));
  const counts = {};
  const globs = pyGet(config, "bundle_globs", {}) || {};
  for (const name of Object.keys(globs)) {
    const matched = new Set([...globSet(vault, globs[name])].map((f) => relOf(vault, f)));
    let n = 0;
    for (const m of matched) if (resolved.has(m)) n++;
    counts[name] = n;
  }
  return counts;
}

export function redactTextFor(relPosix, text, config) {
  const r = pyGet(config, "redact", {});
  text = redact.stripFrontmatterFields(text, pyGet(r, "frontmatter_fields", []));
  text = redact.stripSections(text, pyGet(r, "sections", []));
  text = redact.stripSectionPrefixes(text, pyGet(r, "section_prefixes", []));
  const tp = pyGet(r, "tracker_personal_sections", {});
  if (pyList(pyGet(tp, "files", [])).includes(relPosix)) {
    text = redact.stripSections(text, pyGet(tp, "titles", []));
  }
  const sr = pyGet(r, "self_redact");
  if (pyTruthy(sr) && relPosix === pyGet(sr, "path")) {
    text = redact.stripFrontmatterFields(text, pyGet(sr, "frontmatter_fields", []));
    text = redact.stripSectionPrefixes(text, pyGet(sr, "section_prefixes", []));
  }
  return text;
}

export function buildProjection(vaultRoot, config, outDir) {
  const vault = vaultPath(vaultRoot);
  const changed = [];
  for (const rel of resolveFiles(vault, config)) {
    const text = readTextUniversal(path.join(vault, ...rel.split("/")));
    const red = redactTextFor(rel, text, config);
    const dst = path.join(outDir, ...rel.split("/"));
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    writeUtf8(dst, red);
    if (red !== text) changed.push(rel);
  }
  return changed;
}

/** Relative paths this pipeline published last run. Empty when absent, which
 *  makes the first run after this change additive rather than destructive. */
export function readManifest(outDir) {
  const p = path.join(outDir, MANIFEST_NAME);
  try {
    if (!fs.statSync(p).isFile()) return new Set();
    const loaded = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(fs.readFileSync(p)));
    const paths = loaded !== null && typeof loaded === "object" && !Array.isArray(loaded) ? loaded.paths ?? [] : [];
    return new Set(Array.isArray(paths) ? paths.filter((x) => typeof x === "string") : []);
  } catch {
    return new Set();
  }
}

/** Thrown when the private manifest names a path outside the share. */
export class ManifestError extends Error {
  constructor(entry) {
    super(
      `The share folder's manifest lists a path outside the share (${entry}). Someone may have edited it. ` +
        "Nothing was deleted or published. Check the folder, delete .shared-brain-manifest.json if you trust " +
        "its contents, and publish again.",
    );
    this.entry = entry;
  }
}

/** Check every path the private manifest lists before anything is deleted or
 *  written. Recipients can write to the share folder, so the manifest is
 *  untrusted input: each entry must be relative, hold no ".." segment (either
 *  slash), and resolve, through its parent's real path, strictly inside the
 *  output folder. Throws ManifestError on the first that does not. */
export function checkManifest(outDir) {
  const entries = readManifest(outDir);
  if (entries.size === 0) return;
  const root = resolveNonStrict(String(outDir));
  for (const rel of entries) {
    const bad =
      rel === "" ||
      rel.includes("\0") ||
      rel.startsWith("/") ||
      rel.startsWith("\\") ||
      /^[A-Za-z]:/.test(rel) ||
      rel.split(/[\\/]/).includes("..");
    if (bad) throw new ManifestError(rel);
    const target = path.resolve(outDir, ...rel.split("/"));
    const real = path.join(resolveNonStrict(path.dirname(target)), path.basename(target));
    if (real === root || !real.startsWith(root.endsWith(path.sep) ? root : root + path.sep)) {
      throw new ManifestError(rel);
    }
  }
}

/** Thrown when a link inside the share folder sits on the path of a file about
 *  to be written. */
export class ShareLinkError extends Error {
  constructor(entry) {
    super(
      `The share folder has a link at ${entry} that points outside the share. Someone may have added it. ` +
        "Nothing was published. Remove the link and publish again.",
    );
    this.entry = entry;
  }
}

/** Before anything is written into the share, refuse when any file about to be
 *  written, or any folder between it and the share root, is a symlink or a
 *  junction. Recipients can add links to the share folder, and a write through
 *  one would land wherever it points. Any link is refused, not only one that
 *  leaves the share: nothing the engine publishes is ever a link. */
export function checkShareLinks(outDir, relPaths) {
  const seen = new Set();
  for (const rel of relPaths) {
    const parts = rel.split("/");
    let cur = path.resolve(outDir);
    for (let i = 0; i < parts.length; i++) {
      cur = path.join(cur, parts[i]);
      const key = parts.slice(0, i + 1).join("/");
      if (seen.has(key)) continue;
      seen.add(key);
      let st;
      try {
        st = fs.lstatSync(cur);
      } catch {
        break; // does not exist yet: nothing below it can be a link
      }
      if (st.isSymbolicLink()) throw new ShareLinkError(key);
    }
  }
}

function listFilesRel(dir, rel = "", out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    const r = rel ? `${rel}/${e.name}` : e.name;
    let isFile = e.isFile();
    let isDir = e.isDirectory();
    if (e.isSymbolicLink()) {
      isDir = false;
      try {
        isFile = fs.statSync(full).isFile();
      } catch {
        isFile = false;
      }
    }
    if (isDir) listFilesRel(full, r, out);
    else if (isFile) out.push(r);
  }
  return out;
}

function listDirsRel(dir, rel = "", out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    const r = rel ? `${rel}/${e.name}` : e.name;
    let isDir = e.isDirectory();
    let descend = isDir;
    if (e.isSymbolicLink()) {
      descend = false;
      try {
        isDir = fs.statSync(full).isDirectory();
      } catch {
        isDir = false;
      }
    }
    if (isDir) out.push(r);
    if (descend) listDirsRel(full, r, out);
  }
  return out;
}

/** Copy the guarded staging tree over outDir, then remove only files this
 *  pipeline published previously that are no longer part of the projection.
 *  Anything the recipient added is left alone. Returns [written, removed]. */
export function syncProjection(staging, outDir) {
  checkManifest(outDir);
  const newPaths = new Set(listFilesRel(staging));
  checkShareLinks(outDir, [...newPaths, MANIFEST_NAME]);
  fs.mkdirSync(outDir, { recursive: true });

  for (const rel of sortedStrings(newPaths)) {
    const dst = path.join(outDir, ...rel.split("/"));
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    fs.copyFileSync(path.join(staging, ...rel.split("/")), dst);
  }

  let removed = 0;
  const previous = readManifest(outDir);
  for (const rel of sortedStrings([...previous].filter((p) => !newPaths.has(p)))) {
    const stale = path.join(outDir, ...rel.split("/"));
    let isFile = false;
    try {
      isFile = fs.statSync(stale).isFile();
    } catch {
      isFile = false;
    }
    if (isFile) {
      fs.unlinkSync(stale);
      removed++;
    }
  }

  // Prune directories we emptied, deepest first. rmdir refuses on any
  // directory still holding a recipient's file, which is what we want.
  const dirs = listDirsRel(outDir).sort((a, b) => b.split("/").length - a.split("/").length);
  for (const d of dirs) {
    try {
      fs.rmdirSync(path.join(outDir, ...d.split("/")));
    } catch {
      // not empty, or not a directory: leave it
    }
  }

  writeUtf8(path.join(outDir, MANIFEST_NAME), pyDumps({ paths: sortedStrings(newPaths) }, { indent: 0 }));
  return [newPaths.size, removed];
}

/** realpath that tolerates a path which does not exist yet: the nearest
 *  existing ancestor is resolved and the rest appended, like Path.resolve(). */
function resolveNonStrict(p) {
  const abs = path.resolve(p);
  const tail = [];
  let cur = abs;
  for (;;) {
    try {
      const real = fs.realpathSync(cur);
      return tail.length ? path.join(real, ...tail.reverse()) : real;
    } catch {
      const parent = path.dirname(cur);
      if (parent === cur) return abs;
      tail.push(path.basename(cur));
      cur = parent;
    }
  }
}

const foldCase = (p) => (process.platform === "darwin" || process.platform === "win32" ? p.toLowerCase() : p);
const within = (child, parent) => {
  const c = foldCase(child);
  const par = foldCase(parent);
  return c === par || c.startsWith(par.endsWith(path.sep) ? par : par + path.sep);
};

/** True when outputDir is the vault root itself or nested inside it (Finding
 *  I4). Publishing there overwrites source notes in place with their own
 *  redacted projections: the projection's relative paths mirror the vault's,
 *  so writing them back under the vault root lands each redacted file directly
 *  on top of the note it was redacted from. Real paths are compared, and on
 *  macOS and Windows without regard to case, so neither a link nor a different
 *  spelling gets past it. */
export function outputDirInsideVault(vaultRoot, outputDir) {
  return within(resolveNonStrict(String(outputDir)), resolveNonStrict(vaultPath(vaultRoot)));
}

/** True when outputDir contains the vault: publishing there would write the
 *  projection over the vault's own folders. Same comparison as above. */
export function outputDirContainsVault(vaultRoot, outputDir) {
  return within(resolveNonStrict(vaultPath(vaultRoot)), resolveNonStrict(String(outputDir)));
}

/** Build and write the recipient-facing manifest + index into `staging`.
 *  Shared by the real publish and the dry-run preview so the two paths stay
 *  symmetric: both write these files into staging BEFORE the guard scan, so the
 *  scan (and, for dry-run, the printed preview) covers them too. */
function writeConnectManifestFiles(vaultRoot, config, staging, changed, brainName, configPath, files) {
  const manifestData = buildConnectManifest(vaultRoot, config, staging, files, {
    changed: new Set(changed),
    brainName,
    configName: pyTruthy(configPath) ? path.basename(String(configPath)) : null,
    publishedAt: isoNow(),
  });
  writeUtf8(path.join(staging, CONNECT_MANIFEST_NAME), pyDumps(manifestData, { indent: 2 }) + "\n");
  writeUtf8(path.join(staging, CONNECT_INDEX_NAME), connectIndexText(manifestData));
}

/** Publish (or preview) one share. Returns the exit code the CLI would give.
 *  Diagnostics go to `io`, never straight to the process, so a caller can
 *  capture them. */
export function publish({
  configPath = null,
  config = null,
  dryRun = false,
  vaultRoot = ".",
  brainName = null,
  io = processIo,
} = {}) {
  const say = (s) => io.stdout.write(s + "\n");
  const warn = (s) => io.stderr.write(s + "\n");

  if (config === null) {
    config = loadConfig(configPath);
    try {
      config = profile.resolve(config, path.dirname(path.resolve(String(configPath))));
    } catch (e) {
      if (e instanceof profile.ProfileError) {
        // Match every other refusal in this function: print "REFUSING TO
        // PUBLISH" to stderr and return 1, rather than let the single most
        // important refusal in the system escape as a raw stack trace into a
        // scheduled job's log.
        warn(`REFUSING TO PUBLISH: ${e.message}`);
        return 1;
      }
      throw e;
    }
  }
  const g0 = pyGet(config, "guard", {});
  if (!pyTruthy(pyGet(g0, "forbidden_patterns")) && !pyTruthy(pyGet(g0, "forbidden_path_fragments"))) {
    warn(
      "REFUSING TO PUBLISH: config has no guard.forbidden_patterns or " +
        "guard.forbidden_path_fragments; the fail-closed guard would scan nothing.",
    );
    return 1;
  }

  const outDirCfg = pyGet(config, "output_dir");
  if (pyTruthy(outDirCfg) && outputDirInsideVault(vaultRoot, outDirCfg)) {
    warn(
      "REFUSING TO PUBLISH: output_dir " +
        `${pyRepr(outDirCfg)} is the vault root or inside it (${pyRepr(String(vaultRoot))}); ` +
        "publishing there would overwrite source notes with their own " +
        "redacted projections.",
    );
    return 1;
  }
  if (pyTruthy(outDirCfg) && outputDirContainsVault(vaultRoot, outDirCfg)) {
    warn(
      "REFUSING TO PUBLISH: output_dir " +
        `${pyRepr(outDirCfg)} contains the vault (${pyRepr(String(vaultRoot))}); ` +
        "publishing there would write the projection over the vault's own folders.",
    );
    return 1;
  }
  if (pyTruthy(outDirCfg)) {
    // The share folder's private manifest is untrusted (recipients can write
    // there): check it before anything is built, deleted or written.
    try {
      checkManifest(pyPathStr(outDirCfg));
    } catch (e) {
      if (e instanceof ManifestError) {
        warn(e.message);
        return 1;
      }
      throw e;
    }
  }

  const counts = bundleCounts(vaultRoot, config);
  const empty = sortedStrings(Object.keys(counts).filter((name) => counts[name] === 0));
  const resolved = resolveAll(vaultRoot, config);
  const files = resolved.files;
  const skipped = skippedLines(resolved);

  const selfRedact = pyGet(pyGet(config, "redact", {}), "self_redact");
  if (pyTruthy(selfRedact) && pyTruthy(pyGet(selfRedact, "path"))) {
    if (!files.includes(selfRedact.path)) {
      warn(
        "REFUSING TO PUBLISH: redact.self_redact.path " +
          `${pyRepr(selfRedact.path)} is not among the resolved files; the ` +
          "path is wrong (typo, or the note moved), so the recipient's own " +
          "grades would not be stripped from their own note.",
      );
      return 1;
    }
  }

  if (pyTruthy(pyGet(config, "manifest"))) {
    // A resolved vault note living at exactly one of the two generated
    // connect-manifest paths would otherwise be silently overwritten by
    // writeConnectManifestFiles staging its own file at that same path. Refuse
    // before anything is written, real or dry-run, and only when the manifest
    // is opted in.
    for (const rel of files) {
      if (rel === CONNECT_MANIFEST_NAME || rel === CONNECT_INDEX_NAME) {
        warn(
          "REFUSING TO PUBLISH: resolved file " +
            `${pyRepr(rel)} collides with a generated manifest file name; ` +
            "rename the note or turn the manifest off for this share.",
        );
        return 1;
      }
    }
  }

  if (dryRun) {
    // Print the full diagnostic (what would publish, per-bundle counts, guard
    // scan) before refusing, so an operator running a dry run against an empty
    // bundle still sees which bundles are healthy.
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "shared-brain-dry-"));
    let changed;
    let violations;
    try {
      changed = new Set(buildProjection(vaultRoot, config, tmp));
      if (pyTruthy(pyGet(config, "manifest"))) {
        writeConnectManifestFiles(vaultRoot, config, tmp, changed, brainName, configPath, files);
      }
      const g = pyGet(config, "guard", {});
      violations = guard.scanOutputDir(tmp, pyGet(g, "forbidden_patterns", []), pyGet(g, "forbidden_path_fragments", []));
      if (pyTruthy(outDirCfg)) {
        try {
          checkShareLinks(pyPathStr(outDirCfg), [...listFilesRel(tmp), README_NAME, MANIFEST_NAME]);
        } catch (e) {
          if (e instanceof ShareLinkError) {
            warn(e.message);
            return 1;
          }
          throw e;
        }
      }
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
    say(`[dry-run] ${files.length} files would publish; ${changed.size} redacted.`);
    for (const name of sortedStrings(Object.keys(counts))) {
      say(`  [bundle] ${String(counts[name]).padStart(5)}  ${name}`);
    }
    for (const rel of files) say(`  + ${rel}${changed.has(rel) ? " (redacted)" : ""}`);
    for (const line of skipped) say(line);
    if (pyTruthy(pyGet(config, "manifest"))) {
      say(`  + ${CONNECT_MANIFEST_NAME} (generated)`);
      say(`  + ${CONNECT_INDEX_NAME} (generated)`);
    }
    if (files.length === 0) {
      warn("REFUSING TO PUBLISH: resolved to zero files; the config's include globs matched nothing in the vault.");
      return 1;
    }
    if (empty.length) {
      warn(
        "REFUSING TO PUBLISH: these bundles resolved to zero files, so a " +
          `vault path has probably moved: ${empty.join(", ")}`,
      );
      return 1;
    }
    if (violations.length) {
      say(`[dry-run] GUARD WOULD FAIL on ${violations.length} violation(s):`);
      for (const [rel, kind, detail] of violations) say(`    ${kind}: ${rel} :: ${detail}`);
      return 1;
    }
    return 0;
  }

  if (files.length === 0) {
    // Real publish: refuse before anything is written, no staging dir and no
    // output dir touched. Distinct from the per-bundle "empty" check below: a
    // flat config with no bundle_globs at all still needs this, since
    // resolveFiles can come back empty with nothing to name.
    for (const line of skipped) say(line);
    warn("REFUSING TO PUBLISH: resolved to zero files; the config's include globs matched nothing in the vault.");
    return 1;
  }

  if (empty.length) {
    // Real publish: refuse before anything is written, no staging dir and no
    // output dir touched.
    warn(
      "REFUSING TO PUBLISH: these bundles resolved to zero files, so a " +
        `vault path has probably moved: ${empty.join(", ")}`,
    );
    return 1;
  }

  if (!pyTruthy(pyGet(config, "output_dir"))) {
    warn("REFUSING TO PUBLISH: config has no output_dir.");
    return 1;
  }

  const outDir = pyPathStr(config.output_dir);
  // Staged in a private tempdir, never as a sibling of the shared folder: an
  // uncaught exception between build and cleanup must never leave an unverified
  // pre-guard tree sitting next to the share. The finally guarantees the
  // staging dir is always removed, exception or not.
  const staging = fs.mkdtempSync(path.join(os.tmpdir(), "shared-brain-staging-"));
  try {
    const buildChanged = buildProjection(vaultRoot, config, staging);
    writeUtf8(path.join(staging, README_NAME), readmeText(brainName));

    if (pyTruthy(pyGet(config, "manifest"))) {
      writeConnectManifestFiles(vaultRoot, config, staging, buildChanged, brainName, configPath, files);
    }

    const g = pyGet(config, "guard", {});
    const violations = guard.scanOutputDir(staging, pyGet(g, "forbidden_patterns", []), pyGet(g, "forbidden_path_fragments", []));
    if (violations.length) {
      warn("GUARD FAILED - nothing published. Violations:");
      for (const [rel, kind, detail] of violations) warn(`  ${kind}: ${rel} :: ${detail}`);
      return 1;
    }

    // Sync rather than swap: the recipient's own files in this folder survive a
    // refresh. The guard has already passed on staging, so nothing unreviewed
    // reaches the shared folder either way.
    let removed;
    try {
      [, removed] = syncProjection(staging, outDir);
    } catch (e) {
      if (e instanceof ManifestError || e instanceof ShareLinkError) {
        warn(e.message);
        return 1;
      }
      throw e;
    }
    for (const line of skipped) say(line);
    say(`Published ${files.length} files to ${outDir}` + (removed ? ` (${removed} stale removed)` : ""));
    return 0;
  } finally {
    fs.rmSync(staging, { recursive: true, force: true });
  }
}

/** The entry `publish-brain` execs: the equivalent of `python -m
 *  shared_brain.publish`. Returns the exit code. */
export function main(argv, io = processIo) {
  let configPath = null;
  let vaultRoot = ".";
  let dryRun = false;
  let brainName = null;
  const usage = "usage: publish --config CONFIG [--vault-root VAULT_ROOT] [--dry-run] [--brain-name BRAIN_NAME]";
  const bad = (msg) => {
    io.stderr.write(`${usage}\npublish: error: ${msg}\n`);
    return 2;
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const val = (name) => {
      if (i + 1 >= argv.length) return undefined;
      i++;
      void name;
      return argv[i];
    };
    if (a === "--dry-run") dryRun = true;
    else if (a === "--config" || a === "--vault-root" || a === "--brain-name") {
      const v = val(a);
      if (v === undefined) return bad(`argument ${a}: expected one argument`);
      if (a === "--config") configPath = v;
      else if (a === "--vault-root") vaultRoot = v;
      else brainName = v;
    } else if (a.startsWith("--config=")) configPath = a.slice(9);
    else if (a.startsWith("--vault-root=")) vaultRoot = a.slice(13);
    else if (a.startsWith("--brain-name=")) brainName = a.slice(13);
    else return bad(`unrecognized arguments: ${a}`);
  }
  if (configPath === null) return bad("the following arguments are required: --config");
  return publish({ configPath, dryRun, vaultRoot, brainName, io });
}
