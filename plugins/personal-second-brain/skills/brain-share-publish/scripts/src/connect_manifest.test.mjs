import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as publish from "./publish.mjs";
import { captureIo } from "./publish.mjs";
import * as profile from "./profile.mjs";
import { makeVault, readTree, withTmp } from "./testing/helpers.mjs";

const pub = (opts) => publish.publish({ io: captureIo(), ...opts });
const sha = (b) => crypto.createHash("sha256").update(b).digest("hex");

test("a file reached by two bundles lists both", () =>
  withTmp((vault) => {
    makeVault(vault, { "Docs/a.md": "x", "Docs/b.md": "y" });
    const config = { include: ["Docs/**/*.md"], bundle_globs: { alpha: ["Docs/**/*.md"], beta: ["Docs/a.md"] } };
    const files = publish.resolveFiles(vault, config);
    const m = publish.bundleMembership(vault, config, files);
    assert.deepEqual(m["Docs/a.md"], ["alpha", "beta"]);
    assert.deepEqual(m["Docs/b.md"], ["alpha"]);
  }));

test("a flat config yields empty membership lists", () =>
  withTmp((vault) => {
    makeVault(vault, { "Docs/a.md": "x" });
    const config = { include: ["Docs/**/*.md"], bundle_globs: {} };
    const m = publish.bundleMembership(vault, config, publish.resolveFiles(vault, config));
    assert.deepEqual(m["Docs/a.md"], []);
  }));

test("schema shape, and the hash is of the redacted content", () =>
  withTmp((vault) =>
    withTmp((staging) => {
      const redacted = "---\n---\nbody\n";
      makeVault(vault, { "Docs/a.md": "---\nsentiment: 4\n---\nbody\n" });
      makeVault(staging, { "Docs/a.md": redacted });
      const config = {
        include: ["Docs/**/*.md"],
        bundle_globs: { alpha: ["Docs/**/*.md"] },
        redact: { frontmatter_fields: ["sentiment"], section_prefixes: ["Team Health"] },
      };
      const files = publish.resolveFiles(vault, config);
      const man = publish.buildConnectManifest(vault, config, staging, files, {
        changed: new Set(["Docs/a.md"]),
        brainName: "Test Brain",
        configName: "test.yml",
        publishedAt: "2026-07-29T08:00:00-04:00",
      });
      assert.deepEqual(Object.keys(man).sort(), ["brain", "config", "files", "published_at", "recipient", "redaction_summary", "schema_version"]);
      assert.equal(man.schema_version, 1);
      assert.equal(man.brain, "Test Brain");
      const entry = man.files[0];
      assert.equal(entry.path, "Docs/a.md");
      assert.deepEqual(entry.bundles, ["alpha"]);
      assert.equal(entry.redacted, true);
      assert.equal(entry.sha256, sha(Buffer.from(redacted)));
      assert.deepEqual(man.redaction_summary.frontmatter_fields_stripped, ["sentiment"]);
      assert.deepEqual(man.redaction_summary.sections_stripped, ["Team Health"]);
    }),
  ));

test("generated files stay out of the file list", () =>
  withTmp((vault) =>
    withTmp((staging) => {
      makeVault(vault, { "Docs/a.md": "x" });
      makeVault(staging, { "Docs/a.md": "x", [publish.README_NAME]: "readme" });
      const config = { include: ["Docs/**/*.md"], bundle_globs: {} };
      const man = publish.buildConnectManifest(vault, config, staging, publish.resolveFiles(vault, config), {
        changed: new Set(),
        brainName: null,
        configName: null,
        publishedAt: "2026-07-29T08:00:00-04:00",
      });
      assert.deepEqual(man.files.map((e) => e.path), ["Docs/a.md"]);
      assert.equal(man.files[0].redacted, false);
    }),
  ));

test("the index groups by bundle and names no person", () => {
  const man = {
    schema_version: 1,
    brain: "Test Brain",
    config: "t.yml",
    recipient: "team",
    published_at: "2026-07-29T08:00:00-04:00",
    files: [
      { path: "Docs/a.md", bundles: ["alpha"], redacted: true, sha256: "0".repeat(64) },
      { path: "Docs/b.md", bundles: [], redacted: false, sha256: "1".repeat(64) },
    ],
    redaction_summary: { frontmatter_fields_stripped: ["sentiment"], sections_stripped: [] },
  };
  const text = publish.connectIndexText(man);
  assert.ok(text.includes("Docs/a.md") && text.includes("alpha") && text.includes("2026-07-29"));
  assert.ok(!text.includes("—"));
  assert.equal(
    text,
    '# What this folder contains\n\nPublished from the "Test Brain" vault on 2026-07-29T08:00:00-04:00.\n\n' +
      "## (unbundled)\n\n- Docs/b.md\n\n## alpha\n\n- Docs/a.md\n\n" +
      "## What is removed before publishing\n\n" +
      "Some content is deliberately stripped from every note in this share before it is published: sentiment.\n\n" +
      "The machine-readable version of this list is `brain-connect-manifest.json`.\n",
  );
});

test("the index says 'the sender' when the brain has no name", () => {
  const text = publish.connectIndexText({ brain: null, files: [], redaction_summary: {} });
  assert.ok(text.includes("Published from the sender on an unrecorded date."));
});

test("compose carries manifest and share_name; manifest defaults false", () => {
  const library = {
    bundles: { alpha: { include: ["Docs/**/*.md"] } },
    packs: { "strip-morale": { frontmatter_fields: ["sentiment"] }, "strip-client-satisfaction": {}, "strip-augusto-context": {} },
    clearances: { sam: "arms-length" },
  };
  const walls = { path_walls: ["Private/"], content_patterns: ["SECRET"], household_path_walls: [], household_content_patterns: [] };
  const base = { recipient: "sam", relationship: "arms-length", output_dir: "/tmp/out", bundles: ["alpha"], self_redact: "People/Sam.md" };
  const on = profile.compose({ ...base, manifest: true }, library, walls);
  assert.equal(on.manifest, true);
  assert.equal(on.share_name, "sam");
  assert.equal(profile.compose(base, library, walls).manifest, false);
});

// ---- publishing with the manifest -----------------------------------------------

const cfgFor = (out, manifest) => {
  const c = {
    include: ["Docs/**/*.md"],
    bundle_globs: { alpha: ["Docs/**/*.md"] },
    output_dir: out,
    redact: { frontmatter_fields: ["sentiment"], section_prefixes: [] },
    guard: { forbidden_patterns: ["^sentiment:"], forbidden_path_fragments: ["Private/"] },
  };
  if (manifest !== undefined) c.manifest = manifest;
  return c;
};

test("no manifest key publishes no generated connect files", () =>
  withTmp((vault) =>
    withTmp((out) => {
      makeVault(vault, { "Docs/a.md": "---\nsentiment: 4\n---\nbody\n" });
      assert.equal(pub({ config: cfgFor(out), vaultRoot: vault }), 0);
      assert.ok(!fs.existsSync(path.join(out, publish.CONNECT_MANIFEST_NAME)));
      assert.ok(!fs.existsSync(path.join(out, publish.CONNECT_INDEX_NAME)));
    }),
  ));

test("opting in publishes the manifest and index, and they pass the guard", () =>
  withTmp((vault) =>
    withTmp((out) => {
      makeVault(vault, { "Docs/a.md": "---\nsentiment: 4\n---\nbody\n" });
      assert.equal(pub({ config: cfgFor(out, true), vaultRoot: vault, brainName: "Test Brain" }), 0);
      const man = JSON.parse(fs.readFileSync(path.join(out, publish.CONNECT_MANIFEST_NAME), "utf8"));
      assert.equal(man.schema_version, 1);
      assert.equal(man.brain, "Test Brain");
      assert.equal(man.files[0].redacted, true);
      assert.equal(man.files[0].sha256, sha(fs.readFileSync(path.join(out, "Docs/a.md"))));
      assert.ok(fs.existsSync(path.join(out, publish.CONNECT_INDEX_NAME)));
    }),
  ));

test("the manifest is indented JSON with a trailing newline and non-ASCII escaped", () =>
  withTmp((vault) =>
    withTmp((out) => {
      makeVault(vault, { "Docs/café.md": "body\n" });
      assert.equal(pub({ config: cfgFor(out, true), vaultRoot: vault, brainName: "Zoë's Brain", configPath: "/x/zoe.yml" }), 0);
      const text = fs.readFileSync(path.join(out, publish.CONNECT_MANIFEST_NAME), "utf8");
      assert.ok(text.endsWith("}\n"));
      assert.ok(text.includes('"brain": "Zo\\u00eb\'s Brain"'));
      assert.ok(text.includes('"path": "Docs/caf\\u00e9.md"'));
      assert.ok(text.includes('"config": "zoe.yml"'));
      assert.match(text, /"published_at": "\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2}"/);
    }),
  ));

test("turning the manifest off removes the generated files on the next publish", () =>
  withTmp((vault) =>
    withTmp((out) => {
      makeVault(vault, { "Docs/a.md": "body\n" });
      assert.equal(pub({ config: cfgFor(out, true), vaultRoot: vault }), 0);
      assert.ok(fs.existsSync(path.join(out, publish.CONNECT_MANIFEST_NAME)));
      assert.equal(pub({ config: cfgFor(out), vaultRoot: vault }), 0);
      assert.ok(!fs.existsSync(path.join(out, publish.CONNECT_MANIFEST_NAME)));
      assert.ok(!fs.existsSync(path.join(out, publish.CONNECT_INDEX_NAME)));
    }),
  ));

test("with and without the flag differ only by the generated files", () =>
  withTmp((vault) =>
    withTmp((off) =>
      withTmp((on) => {
        makeVault(vault, { "Docs/a.md": "---\nsentiment: 4\n---\nbody\n" });
        assert.equal(pub({ config: cfgFor(off), vaultRoot: vault }), 0);
        assert.equal(pub({ config: cfgFor(on, true), vaultRoot: vault }), 0);
        const a = readTree(off);
        const b = readTree(on);
        assert.deepEqual(
          Object.keys(b).filter((k) => !(k in a)).sort(),
          [publish.CONNECT_INDEX_NAME, publish.CONNECT_MANIFEST_NAME].sort(),
        );
        for (const rel of Object.keys(a).filter((k) => k !== publish.MANIFEST_NAME)) {
          assert.ok(a[rel].equals(b[rel]), `${rel} differs`);
        }
      }),
    ),
  ));

test("recipient-added files still survive", () =>
  withTmp((vault) =>
    withTmp((out) => {
      makeVault(vault, { "Docs/a.md": "body\n" });
      assert.equal(pub({ config: cfgFor(out, true), vaultRoot: vault }), 0);
      fs.writeFileSync(path.join(out, "my-notes.md"), "recipient's own file");
      assert.equal(pub({ config: cfgFor(out, true), vaultRoot: vault }), 0);
      assert.ok(fs.existsSync(path.join(out, "my-notes.md")));
    }),
  ));

test("a dry run with the manifest previews the connect files and writes nothing", () =>
  withTmp((vault) =>
    withTmp((out) => {
      makeVault(vault, { "Docs/a.md": "---\nsentiment: 4\n---\nbody\n" });
      const io = captureIo();
      assert.equal(pub({ config: cfgFor(out, true), dryRun: true, vaultRoot: vault, brainName: "Test Brain", io }), 0);
      assert.ok(io.out().includes(publish.CONNECT_MANIFEST_NAME));
      assert.deepEqual(fs.readdirSync(out), []);
    }),
  ));

test("a dry run without the manifest never mentions it", () =>
  withTmp((vault) =>
    withTmp((out) => {
      makeVault(vault, { "Docs/a.md": "---\nsentiment: 4\n---\nbody\n" });
      const io = captureIo();
      assert.equal(pub({ config: cfgFor(out), dryRun: true, vaultRoot: vault, brainName: "Test Brain", io }), 0);
      assert.ok(!io.out().includes(publish.CONNECT_MANIFEST_NAME));
    }),
  ));

// ---- name collisions --------------------------------------------------------------

const collisionCfg = (out, include, manifest) => {
  const c = { include, output_dir: out, guard: { forbidden_patterns: ["NEVERSHARE"] } };
  if (manifest !== undefined) c.manifest = manifest;
  return c;
};

test("a note at the root named _index.md refuses with the manifest on", () =>
  withTmp((vault) =>
    withTmp((out) => {
      makeVault(vault, { [publish.CONNECT_INDEX_NAME]: "hand-written root index\n" });
      const io = captureIo();
      assert.equal(pub({ config: collisionCfg(out, ["*.md"], true), vaultRoot: vault, io }), 1);
      assert.ok(
        io.err().includes(
          "REFUSING TO PUBLISH: resolved file '_index.md' collides with a generated manifest file name; rename the note or turn the manifest off for this share.",
        ),
      );
      assert.deepEqual(fs.readdirSync(out), []);
    }),
  ));

test("a root _index.md without the manifest key publishes fine", () =>
  withTmp((vault) =>
    withTmp((out) => {
      makeVault(vault, { [publish.CONNECT_INDEX_NAME]: "hand-written root index\n" });
      assert.equal(pub({ config: collisionCfg(out, ["*.md"]), vaultRoot: vault }), 0);
      assert.ok(fs.existsSync(path.join(out, publish.CONNECT_INDEX_NAME)));
    }),
  ));

test("a note named brain-connect-manifest.json refuses with the manifest on", () =>
  withTmp((vault) =>
    withTmp((out) => {
      makeVault(vault, { [publish.CONNECT_MANIFEST_NAME]: "{}" });
      const io = captureIo();
      assert.equal(pub({ config: collisionCfg(out, ["*.json"], true), vaultRoot: vault, io }), 1);
      assert.ok(io.err().includes("REFUSING TO PUBLISH: resolved file 'brain-connect-manifest.json' collides with a generated manifest file name"));
      assert.deepEqual(fs.readdirSync(out), []);
    }),
  ));

test("a dry-run collision refuses before any write", () =>
  withTmp((vault) =>
    withTmp((out) => {
      makeVault(vault, { [publish.CONNECT_INDEX_NAME]: "hand-written root index\n" });
      const io = captureIo();
      assert.equal(pub({ config: collisionCfg(out, ["*.md"], true), vaultRoot: vault, dryRun: true, io }), 1);
      assert.ok(io.err().includes("REFUSING TO PUBLISH: resolved file '_index.md' collides"));
      assert.deepEqual(fs.readdirSync(out), []);
    }),
  ));

// ---- docs convention ---------------------------------------------------------------

test("the receive skill's docs state read-only and never instruct editing the share", () => {
  const skills = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
  const skill = fs.readFileSync(path.join(skills, "brain-share-receive", "SKILL.md"), "utf8");
  const setup = fs.readFileSync(path.join(skills, "brain-share-receive", "references", "recipient-setup.md"), "utf8");
  for (const text of [skill, setup]) {
    assert.ok(text.includes("read-only"));
    assert.ok(!text.includes("edit the shared"));
    assert.ok(!text.includes("edit files in 30 - Resources/Shared"));
  }
  const hard = skill.split("## Hard rules")[1].split("## Instructions")[0];
  assert.ok(hard.includes("Never edit"));
});
