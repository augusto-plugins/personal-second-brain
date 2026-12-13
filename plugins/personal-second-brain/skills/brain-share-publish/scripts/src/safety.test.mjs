// Four fail-closed safety rules of the sharing engine: the private manifest is
// untrusted input, links are never followed, non-text files are skipped, and
// the output folder can never be (or contain) the vault.

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import * as publish from "./publish.mjs";
import { captureIo, MANIFEST_NAME } from "./publish.mjs";
import { makeVault, withTmp } from "./testing/helpers.mjs";

const GUARD = { forbidden_patterns: ["^never-appears$"] };
const run = (opts) => {
  const io = captureIo();
  const rc = publish.publish({ ...opts, io });
  return { rc, out: io.out(), err: io.err() };
};
const link = (target, at, type) => fs.symlinkSync(target, at, type);

// ---- 1. the private manifest is untrusted ----------------------------------------------

const MANIFEST_REFUSAL = (p) =>
  `The share folder's manifest lists a path outside the share (${p}). Someone may have edited it. ` +
  "Nothing was deleted or published. Check the folder, delete .shared-brain-manifest.json if you trust its contents, and publish again.";

function manifestCase(t, entries, { symlinkDir = false } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "bs-man-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const vault = path.join(root, "vault");
  const share = path.join(root, "share");
  const elsewhere = path.join(root, "elsewhere");
  makeVault(vault, { "Docs/a.md": "a\n" });
  makeVault(share, { "kept-by-recipient.md": "mine\n" });
  makeVault(root, { "victim.txt": "do not delete\n" });
  makeVault(elsewhere, { "victim.txt": "do not delete\n" });
  if (symlinkDir) link(elsewhere, path.join(share, "linked"), "dir");
  fs.writeFileSync(path.join(share, MANIFEST_NAME), JSON.stringify({ paths: entries }));
  return { root, vault, share, elsewhere };
}

const MANIFEST_BAD = [
  ["a parent-relative path", () => "../victim.txt"],
  ["a nested parent-relative path", () => "Docs/../../victim.txt"],
  ["an absolute path", ({ root }) => path.join(root, "victim.txt")],
  ["a Windows backslash parent path", () => "..\\victim.txt"],
  ["a Windows drive path", () => "C:\\Windows\\win.ini"],
  ["a Windows drive path with a forward slash", () => "C:/Windows/win.ini"],
  ["a UNC path", () => "\\\\server\\share\\victim.txt"],
  ["the share folder itself", () => "."],
];
for (const [name, mk] of MANIFEST_BAD) {
  test(`manifest with ${name} stops the publish before anything is deleted or written`, (t) => {
    const c = manifestCase(t, []);
    const entry = mk(c);
    fs.writeFileSync(path.join(c.share, MANIFEST_NAME), JSON.stringify({ paths: [entry] }));
    const before = fs.readFileSync(path.join(c.share, MANIFEST_NAME), "utf8");
    for (const dryRun of [false, true]) {
      const r = run({ config: { include: ["Docs/*.md"], output_dir: c.share, guard: GUARD }, vaultRoot: c.vault, dryRun });
      assert.equal(r.rc, 1, `dryRun=${dryRun}`);
      assert.ok(r.err.includes(MANIFEST_REFUSAL(entry)), r.err);
    }
    assert.ok(fs.existsSync(path.join(c.root, "victim.txt")));
    assert.ok(fs.existsSync(path.join(c.elsewhere, "victim.txt")));
    assert.ok(fs.existsSync(path.join(c.share, "kept-by-recipient.md")));
    assert.ok(!fs.existsSync(path.join(c.share, "Docs")), "nothing was published");
    assert.equal(fs.readFileSync(path.join(c.share, MANIFEST_NAME), "utf8"), before, "manifest untouched");
  });
}

test("manifest with a path through a symlinked folder stops the publish", (t) => {
  const c = manifestCase(t, ["linked/victim.txt"], { symlinkDir: true });
  const r = run({ config: { include: ["Docs/*.md"], output_dir: c.share, guard: GUARD }, vaultRoot: c.vault });
  assert.equal(r.rc, 1);
  assert.ok(r.err.includes(MANIFEST_REFUSAL("linked/victim.txt")), r.err);
  assert.ok(fs.existsSync(path.join(c.elsewhere, "victim.txt")), "the victim outside the share survives");
  assert.ok(!fs.existsSync(path.join(c.share, "Docs")));
});

test("a normal manifest still removes its own stale files", (t) => {
  const c = manifestCase(t, ["Docs/old.md", "Docs/a.md"]);
  makeVault(c.share, { "Docs/old.md": "old\n" });
  const r = run({ config: { include: ["Docs/*.md"], output_dir: c.share, guard: GUARD }, vaultRoot: c.vault });
  assert.equal(r.rc, 0, r.err);
  assert.ok(!fs.existsSync(path.join(c.share, "Docs", "old.md")));
  assert.ok(fs.existsSync(path.join(c.share, "Docs", "a.md")));
  assert.ok(fs.existsSync(path.join(c.share, "kept-by-recipient.md")));
});

// ---- 2. links are never followed ----------------------------------------------------------

function linkVault(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "bs-link-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const vault = path.join(root, "vault");
  const outside = path.join(root, "outside");
  makeVault(vault, { "Docs/a.md": "a\n", "real/x.md": "x\n", "Docs/real-file.md": "r\n" });
  makeVault(outside, { "y.md": "y\n", "secret.md": "s\n" });
  link(path.join(vault, "real"), path.join(vault, "Docs", "inside-dir"), "dir");
  link(outside, path.join(vault, "Docs", "outside-dir"), "dir");
  link(path.join(vault, "real", "x.md"), path.join(vault, "Docs", "inside-file.md"), "file");
  link(path.join(outside, "secret.md"), path.join(vault, "Docs", "outside-file.md"), "file");
  return { root, vault, outside, out: path.join(root, "share") };
}
const LINK_CFG = (out) => ({ include: ["Docs/*.md", "Docs/*/*.md", "Docs/outside-dir/y.md"], output_dir: out, guard: GUARD });

test("symlinked files and folders, inside or outside the vault, are not published and are listed", (t) => {
  const c = linkVault(t);
  const cfg = LINK_CFG(c.out);
  assert.deepEqual(publish.resolveFiles(c.vault, cfg), ["Docs/a.md", "Docs/real-file.md"]);
  for (const dryRun of [true, false]) {
    const r = run({ config: cfg, vaultRoot: c.vault, dryRun });
    assert.equal(r.rc, 0, r.err);
    assert.match(r.out, /Skipped: links \(4\)/);
    for (const p of ["Docs/inside-dir", "Docs/outside-dir", "Docs/inside-file.md", "Docs/outside-file.md"]) {
      assert.ok(r.out.includes(`  - ${p}\n`), `${p} listed:\n${r.out}`);
    }
    assert.ok(!/Skipped: not text/.test(r.out));
  }
  const published = fs.readdirSync(path.join(c.out, "Docs")).sort();
  assert.deepEqual(published, ["a.md", "real-file.md"]);
});

test("a vault with no links prints no Skipped section", (t) => {
  const c = linkVault(t);
  const r = run({ config: { include: ["Docs/a.md"], output_dir: c.out, guard: GUARD }, vaultRoot: c.vault });
  assert.equal(r.rc, 0);
  assert.ok(!r.out.includes("Skipped"));
});

// ---- 3. non-text files are skipped, not a crash ----------------------------------------------

test("a PDF-like binary file is skipped and listed, and the publish succeeds", (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "bs-bin-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const vault = path.join(root, "vault");
  const out = path.join(root, "share");
  makeVault(vault, {
    "Docs/a.md": "a\n",
    "Docs/report.pdf": Buffer.concat([Buffer.from("%PDF-1.4\n"), Buffer.from([0x00, 0xff, 0xd8, 0xff, 0xe0])]),
    "Docs/latin1.md": Buffer.from([0x61, 0xff, 0x62, 0x0a]),
    "Docs/late-bad.md": Buffer.concat([Buffer.from("x".repeat(9000)), Buffer.from([0xff, 0x0a])]),
  });
  const cfg = { include: ["Docs/*"], output_dir: out, guard: GUARD };
  assert.deepEqual(publish.resolveFiles(vault, cfg), ["Docs/a.md"]);
  for (const dryRun of [true, false]) {
    const r = run({ config: cfg, vaultRoot: vault, dryRun });
    assert.equal(r.rc, 0, r.err);
    assert.match(r.out, /Skipped: not text \(3\)/);
    for (const p of ["Docs/report.pdf", "Docs/latin1.md", "Docs/late-bad.md"]) assert.ok(r.out.includes(`  - ${p}\n`), r.out);
    assert.ok(!r.out.includes("Skipped: links"));
  }
  assert.deepEqual(fs.readdirSync(path.join(out, "Docs")), ["a.md"]);
});

test("a NUL byte in the first 8 KB makes valid UTF-8 count as not text", (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "bs-nul-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  makeVault(path.join(root, "v"), { "a.md": "ok\n", "nul.md": "ab\u0000cd\n" });
  assert.deepEqual(publish.resolveFiles(path.join(root, "v"), { include: ["*.md"] }), ["a.md"]);
});

test("a multi-byte character cut by the 8 KB boundary is still text", (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "bs-utf-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  makeVault(path.join(root, "v"), { "u.md": "é".repeat(5000) });
  assert.deepEqual(publish.resolveFiles(path.join(root, "v"), { include: ["*.md"] }), ["u.md"]);
});

test("the guard refuses a non-text file that reaches the staging tree", async () => {
  const guard = await import("./guard.mjs");
  withTmp((d) => {
    fs.writeFileSync(path.join(d, "x.pdf"), Buffer.from([0x00, 0xff, 0xfe]));
    assert.deepEqual(guard.scanOutputDir(d, ["zzz"], ["nope/"]), [["x.pdf", "binary", "not text"]]);
  });
});

// ---- 4. the output folder and the vault ----------------------------------------------------------

function caseInsensitiveFs(dir) {
  const probe = path.join(dir, "CaseProbe");
  fs.mkdirSync(probe);
  const ci = fs.existsSync(path.join(dir, "caseprobe"));
  fs.rmdirSync(probe);
  return ci;
}

test("an output folder spelling the vault path in another case is refused", (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "bs-case-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  if (process.platform !== "darwin" && process.platform !== "win32") return t.skip("case-sensitive platform");
  if (!caseInsensitiveFs(root)) return t.skip("case-sensitive file system");
  const vault = path.join(root, "MyVault");
  makeVault(vault, { "Docs/a.md": "SOURCE NOTE\n" });
  for (const out of [path.join(root, "myvault"), path.join(root, "MYVAULT", "share"), path.join(root, "myvault", "Docs")]) {
    const r = run({ config: { include: ["Docs/*.md"], output_dir: out, guard: GUARD }, vaultRoot: vault });
    assert.equal(r.rc, 1, out);
    assert.match(r.err, /REFUSING TO PUBLISH: output_dir/);
  }
  assert.equal(fs.readFileSync(path.join(vault, "Docs", "a.md"), "utf8"), "SOURCE NOTE\n");
  assert.deepEqual(fs.readdirSync(vault), ["Docs"]);
});

test("an output folder that is, or contains, the vault is refused", (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "bs-out-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const vault = path.join(root, "parent", "vault");
  makeVault(vault, { "Docs/a.md": "SOURCE NOTE\n" });
  for (const out of [path.join(root, "parent"), root, vault, path.join(vault, "x"), path.join(root, "parent", "vault", "..")]) {
    for (const dryRun of [false, true]) {
      const r = run({ config: { include: ["Docs/*.md"], output_dir: out, guard: GUARD }, vaultRoot: vault, dryRun });
      assert.equal(r.rc, 1, `${out} dryRun=${dryRun}`);
      assert.match(r.err, /REFUSING TO PUBLISH: output_dir/);
    }
  }
  assert.equal(fs.readFileSync(path.join(vault, "Docs", "a.md"), "utf8"), "SOURCE NOTE\n");
  assert.deepEqual(fs.readdirSync(path.join(root, "parent")), ["vault"]);
});

test("an output folder reached through a link to the vault is refused, whichever way the vault is named", (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "bs-outlink-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const vault = path.join(root, "vault");
  makeVault(vault, { "Docs/a.md": "SOURCE NOTE\n" });
  link(vault, path.join(root, "alias"), "dir");
  const vaultViaLink = path.join(root, "alias");
  for (const [out, v] of [[path.join(root, "alias", "x"), vault], [path.join(vault, "x"), vaultViaLink], [path.join(root, "alias"), vaultViaLink]]) {
    const r = run({ config: { include: ["Docs/*.md"], output_dir: out, guard: GUARD }, vaultRoot: v });
    assert.equal(r.rc, 1, out);
  }
  assert.equal(fs.readFileSync(path.join(vault, "Docs", "a.md"), "utf8"), "SOURCE NOTE\n");
});

// ---- 5. a link planted in the share folder cannot redirect writes ------------------------------

const LINK_REFUSAL = (p) =>
  `The share folder has a link at ${p} that points outside the share. Someone may have added it. ` +
  "Nothing was published. Remove the link and publish again.";

test("a recipient-planted symlinked folder in the share stops the publish; nothing is written at the target", (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "bs-plant-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const vault = path.join(root, "vault");
  const share = path.join(root, "share");
  const target = path.join(root, "target");
  makeVault(vault, { "Docs/a.md": "a\n", "Docs/deep/b.md": "b\n", "top.md": "t\n" });
  makeVault(target, { "keep.txt": "k\n" });
  makeVault(share, { "mine.md": "m\n" });
  link(target, path.join(share, "Docs"), "dir");
  for (const dryRun of [true, false]) {
    const r = run({ config: { include: ["Docs/**/*.md", "top.md"], output_dir: share, guard: GUARD }, vaultRoot: vault, dryRun });
    assert.equal(r.rc, 1, `dryRun=${dryRun}`);
    assert.ok(r.err.includes(LINK_REFUSAL("Docs")), r.err);
  }
  assert.deepEqual(fs.readdirSync(target), ["keep.txt"]);
  assert.ok(!fs.existsSync(path.join(share, "top.md")), "nothing else was published");
  assert.ok(!fs.existsSync(path.join(share, MANIFEST_NAME)));
});

test("a planted link at a file's own path, or one pointing inside the share, is refused too", (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "bs-plant2-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const vault = path.join(root, "vault");
  const share = path.join(root, "share");
  makeVault(vault, { "a.md": "a\n", "Docs/b.md": "b\n" });
  makeVault(root, { "victim.md": "do not overwrite\n" });
  makeVault(share, { "real/x.md": "x\n" });
  link(path.join(root, "victim.md"), path.join(share, "a.md"), "file");
  link(path.join(share, "real"), path.join(share, "Docs"), "dir");
  const r = run({ config: { include: ["a.md", "Docs/*.md"], output_dir: share, guard: GUARD }, vaultRoot: vault });
  assert.equal(r.rc, 1);
  assert.match(r.err, /The share folder has a link at (a\.md|Docs) that points outside the share\./);
  assert.equal(fs.readFileSync(path.join(root, "victim.md"), "utf8"), "do not overwrite\n");
  assert.deepEqual(fs.readdirSync(path.join(share, "real")), ["x.md"]);
});
