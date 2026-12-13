import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import * as publish from "./publish.mjs";
import { captureIo } from "./publish.mjs";
import { makeVault, readTree, withTmp } from "./testing/helpers.mjs";

const pub = (opts) => publish.publish(opts);
const readText = (...p) => fs.readFileSync(path.join(...p), "utf8");

test("resolveFiles: include minus exclude", () =>
  withTmp((d) => {
    makeVault(d, {
      "30 - Resources/Companies/A.md": "a",
      "30 - Resources/Companies/B.md": "b",
      "20 - Projects/Client/Engagement.md": "e",
      "20 - Projects/CGO Hire/candidate.md": "secret",
      "20 - Projects/Client/Proposal - 2026.md": "price",
    });
    const cfg = {
      include: ["30 - Resources/Companies/*.md", "20 - Projects/*/**/*.md"],
      exclude: ["20 - Projects/CGO Hire/**/*", "20 - Projects/**/Proposal*.md"],
    };
    assert.deepEqual(new Set(publish.resolveFiles(d, cfg)), new Set([
      "30 - Resources/Companies/A.md",
      "30 - Resources/Companies/B.md",
      "20 - Projects/Client/Engagement.md",
    ]));
  }));

test("resolveFiles: weekly_reviews_keep keeps the newest N by name", () =>
  withTmp((d) => {
    makeVault(d, {
      "40 - Archive/Weekly Reviews/2026-W27.md": "old",
      "40 - Archive/Weekly Reviews/2026-W28.md": "mid",
      "40 - Archive/Weekly Reviews/2026-W29.md": "new",
    });
    const cfg = { include: ["40 - Archive/Weekly Reviews/*.md"], weekly_reviews_keep: 2 };
    assert.deepEqual(publish.resolveFiles(d, cfg).map((r) => path.basename(r)), ["2026-W28.md", "2026-W29.md"]);
  }));

test("resolveFiles: keep zero keeps none", () =>
  withTmp((d) => {
    makeVault(d, { "40 - Archive/Weekly Reviews/2026-W28.md": "mid", "40 - Archive/Weekly Reviews/2026-W29.md": "new" });
    assert.deepEqual(publish.resolveFiles(d, { include: ["40 - Archive/Weekly Reviews/*.md"], weekly_reviews_keep: 0 }), []);
  }));

test("resolveFiles: a keep that is not a whole number stops, as a Python slice would", () =>
  withTmp((d) => {
    makeVault(d, { "40 - Archive/Weekly Reviews/a.md": "x" });
    assert.throws(() => publish.resolveFiles(d, { include: ["40 - Archive/Weekly Reviews/*.md"], weekly_reviews_keep: "8" }), TypeError);
  }));

test("resolveFiles: sorted in Path order, segment by segment", () =>
  withTmp((d) => {
    makeVault(d, { "a-b/c.md": "", "a/b.md": "", "a/a.md": "", "B/z.md": "" });
    assert.deepEqual(publish.resolveFiles(d, { include: ["**/*.md"] }), ["B/z.md", "a/a.md", "a/b.md", "a-b/c.md"]);
  }));

const REDACT_CFG = {
  redact: {
    frontmatter_fields: ["client_satisfaction", "sentiment"],
    sections: ["Client Satisfaction", "Team Health"],
    tracker_personal_sections: { files: ["10 - Areas/Action List.md"], titles: ["Personal"] },
  },
};

test("projection redacts and writes preserving paths", () =>
  withTmp((vault) =>
    withTmp((out) => {
      makeVault(vault, {
        "30 - Resources/Companies/A.md":
          "---\ntype: company\nclient_satisfaction: 4\n---\n## Firmographics\nkept\n## Client Satisfaction\nsecret\n",
        "10 - Areas/Action List.md": "## Today\nwork item\n## Personal\ndentist\n",
      });
      const cfg = { ...REDACT_CFG, include: ["30 - Resources/Companies/*.md", "10 - Areas/Action List.md"] };
      const changed = publish.buildProjection(vault, cfg, out);
      const a = readText(out, "30 - Resources/Companies/A.md");
      assert.ok(a.includes("## Firmographics"));
      assert.ok(!a.includes("client_satisfaction: 4"));
      assert.ok(!a.includes("secret"));
      const al = readText(out, "10 - Areas/Action List.md");
      assert.ok(al.includes("work item"));
      assert.ok(!al.includes("dentist"));
      assert.ok(changed.includes("30 - Resources/Companies/A.md"));
      assert.ok(changed.includes("10 - Areas/Action List.md"));
    }),
  ));

test("projection reads text as Python does: CRLF becomes LF, a BOM stays", () =>
  withTmp((vault) =>
    withTmp((out) => {
      makeVault(vault, { "a.md": Buffer.from("﻿line1\r\nline2\rline3\n", "utf8") });
      publish.buildProjection(vault, { include: ["*.md"] }, out);
      assert.equal(fs.readFileSync(path.join(out, "a.md"), "utf8"), "﻿line1\nline2\nline3\n");
    }),
  ));

test("projection leaves out a file that is not valid UTF-8 rather than publishing replacement characters", () =>
  withTmp((vault) =>
    withTmp((out) => {
      makeVault(vault, { "a.md": Buffer.from([0x61, 0xff, 0x62]), "b.md": "fine\n" });
      assert.deepEqual(publish.buildProjection(vault, { include: ["*.md"] }, out), []);
      assert.deepEqual(fs.readdirSync(out), ["b.md"]);
    }),
  ));

// ---- orchestration ----------------------------------------------------------

const baseCfg = (out) => ({
  output_dir: out,
  include: ["30 - Resources/Companies/*.md"],
  redact: { frontmatter_fields: ["client_satisfaction"], sections: ["Client Satisfaction"] },
  guard: { forbidden_patterns: ["client_satisfaction", "^## Client Satisfaction"], forbidden_path_fragments: ["10 - Areas/Me/Mental Health/"] },
});

test("a clean publish succeeds", () =>
  withTmp((vault) =>
    withTmp((base) => {
      makeVault(vault, {
        "30 - Resources/Companies/A.md":
          "---\ntype: company\nclient_satisfaction: 4\n---\n## Client Satisfaction\nsecret\n## Firmographics\nok\n",
      });
      const out = path.join(base, "shared");
      assert.equal(pub({ config: baseCfg(out), vaultRoot: vault, io: captureIo() }), 0);
      const a = readText(out, "30 - Resources/Companies/A.md");
      assert.ok(!a.includes("client_satisfaction"));
      assert.ok(!a.includes("secret"));
    }),
  ));

test("a guard failure publishes nothing", () =>
  withTmp((vault) =>
    withTmp((base) => {
      makeVault(vault, {
        "30 - Resources/Companies/A.md": "---\ntype: company\n---\n## Firmographics\nok\n",
        "30 - Resources/Companies/Leak.md": "---\ntype: company\nclient_satisfaction: 2\n---\nverbatim quote\n",
      });
      const cfg = baseCfg(path.join(base, "shared"));
      cfg.redact = { frontmatter_fields: [], sections: [] }; // break redaction on purpose
      const io = captureIo();
      assert.equal(pub({ config: cfg, vaultRoot: vault, io }), 1);
      assert.ok(!fs.existsSync(path.join(base, "shared")));
      assert.ok(io.err().startsWith("GUARD FAILED - nothing published. Violations:\n"));
      assert.ok(io.err().includes("  content: 30 - Resources/Companies/Leak.md :: client_satisfaction\n"));
    }),
  ));

test("a dry run writes nothing to the target", () =>
  withTmp((vault) =>
    withTmp((base) => {
      makeVault(vault, { "30 - Resources/Companies/A.md": "---\ntype: company\n---\nok\n" });
      const out = path.join(base, "shared");
      assert.equal(pub({ config: baseCfg(out), vaultRoot: vault, dryRun: true, io: captureIo() }), 0);
      assert.ok(!fs.existsSync(out));
    }),
  ));

test("a missing guard block refuses", () =>
  withTmp((vault) =>
    withTmp((base) => {
      makeVault(vault, { "30 - Resources/Companies/A.md": "ok" });
      const out = path.join(base, "shared");
      assert.equal(pub({ config: { output_dir: out, include: ["30 - Resources/Companies/*.md"] }, vaultRoot: vault, io: captureIo() }), 1);
      assert.ok(!fs.existsSync(out));
    }),
  ));

test("empty guard lists refuse", () =>
  withTmp((vault) =>
    withTmp((base) => {
      makeVault(vault, { "30 - Resources/Companies/A.md": "ok" });
      const out = path.join(base, "shared");
      const cfg = { output_dir: out, include: ["30 - Resources/Companies/*.md"], guard: { forbidden_patterns: [], forbidden_path_fragments: [] } };
      assert.equal(pub({ config: cfg, vaultRoot: vault, io: captureIo() }), 1);
      assert.ok(!fs.existsSync(out));
    }),
  ));

test("a guard pattern the translator cannot read stops the publish and writes nothing", () =>
  withTmp((vault) =>
    withTmp((base) => {
      makeVault(vault, { "30 - Resources/Companies/A.md": "ok" });
      const out = path.join(base, "shared");
      const cfg = { output_dir: out, include: ["30 - Resources/Companies/*.md"], guard: { forbidden_patterns: ["a*+"] } };
      assert.throws(() => pub({ config: cfg, vaultRoot: vault, io: captureIo() }), /cannot translate/);
      assert.ok(!fs.existsSync(out));
    }),
  ));

// ---- non-destructive sync ----------------------------------------------------

const syncCfg = (out) => ({
  include: ["30 - Resources/Companies/*.md"],
  output_dir: out,
  guard: { forbidden_patterns: ["NEVERSHARE"] },
});

test("recipient files survive a refresh", () =>
  withTmp((d) => {
    const vault = path.join(d, "vault");
    const out = path.join(d, "out");
    makeVault(vault, { "30 - Resources/Companies/A.md": "a" });
    const cfg = syncCfg(out);
    assert.equal(pub({ config: cfg, vaultRoot: vault, io: captureIo() }), 0);
    makeVault(out, {
      "My Notes.md": "mine",
      "Review/Playbook Snapshot.md": "snap",
      "30 - Resources/Companies/Mine.md": "mine",
    });
    assert.equal(pub({ config: cfg, vaultRoot: vault, io: captureIo() }), 0);
    assert.equal(readText(out, "My Notes.md"), "mine");
    assert.equal(readText(out, "Review", "Playbook Snapshot.md"), "snap");
    assert.equal(readText(out, "30 - Resources", "Companies", "Mine.md"), "mine");
    assert.equal(readText(out, "30 - Resources", "Companies", "A.md"), "a");
  }));

test("a stale published file is removed", () =>
  withTmp((d) => {
    const vault = path.join(d, "vault");
    const out = path.join(d, "out");
    makeVault(vault, { "30 - Resources/Companies/A.md": "a", "30 - Resources/Companies/B.md": "b" });
    const cfg = syncCfg(out);
    pub({ config: cfg, vaultRoot: vault, io: captureIo() });
    assert.ok(fs.existsSync(path.join(out, "30 - Resources/Companies/B.md")));
    fs.unlinkSync(path.join(vault, "30 - Resources/Companies/B.md"));
    const io = captureIo();
    pub({ config: cfg, vaultRoot: vault, io });
    assert.ok(!fs.existsSync(path.join(out, "30 - Resources/Companies/B.md")));
    assert.ok(fs.existsSync(path.join(out, "30 - Resources/Companies/A.md")));
    assert.ok(io.out().includes("(1 stale removed)"));
  }));

test("published edits are overwritten", () =>
  withTmp((d) => {
    const vault = path.join(d, "vault");
    const out = path.join(d, "out");
    makeVault(vault, { "30 - Resources/Companies/A.md": "canonical" });
    const cfg = syncCfg(out);
    pub({ config: cfg, vaultRoot: vault, io: captureIo() });
    fs.writeFileSync(path.join(out, "30 - Resources/Companies/A.md"), "tampered");
    pub({ config: cfg, vaultRoot: vault, io: captureIo() });
    assert.equal(readText(out, "30 - Resources/Companies/A.md"), "canonical");
  }));

test("the README and the private manifest are written", () =>
  withTmp((d) => {
    const vault = path.join(d, "vault");
    const out = path.join(d, "out");
    makeVault(vault, { "30 - Resources/Companies/A.md": "a" });
    pub({ config: syncCfg(out), vaultRoot: vault, io: captureIo() });
    assert.ok(readText(out, publish.README_NAME).includes("generated"));
    assert.ok(publish.readManifest(out).has("30 - Resources/Companies/A.md"));
    assert.equal(
      readText(out, publish.MANIFEST_NAME),
      '{\n"paths": [\n"30 - Resources/Companies/A.md",\n"README-READ-ONLY.md"\n]\n}',
    );
  }));

test("a guard failure leaves the existing folder intact", () =>
  withTmp((d) => {
    const vault = path.join(d, "vault");
    const out = path.join(d, "out");
    makeVault(vault, { "30 - Resources/Companies/A.md": "a" });
    const cfg = syncCfg(out);
    pub({ config: cfg, vaultRoot: vault, io: captureIo() });
    fs.writeFileSync(path.join(vault, "30 - Resources/Companies/A.md"), "NEVERSHARE");
    assert.equal(pub({ config: cfg, vaultRoot: vault, io: captureIo() }), 1);
    assert.equal(readText(out, "30 - Resources/Companies/A.md"), "a");
  }));

test("a corrupt private manifest reads as empty: additive, never destructive", () =>
  withTmp((d) => {
    fs.writeFileSync(path.join(d, publish.MANIFEST_NAME), "{nope");
    assert.equal(publish.readManifest(d).size, 0);
    fs.writeFileSync(path.join(d, publish.MANIFEST_NAME), '["a"]');
    assert.equal(publish.readManifest(d).size, 0);
  }));

// ---- self redaction ----------------------------------------------------------

test("only the named note loses its own grades", () => {
  const cfg = {
    redact: {
      frontmatter_fields: [],
      section_prefixes: [],
      self_redact: { path: "30 - Resources/People/Jordan Reyes.md", frontmatter_fields: ["sentiment"], section_prefixes: ["Team Health"] },
    },
  };
  const own = "---\ntype: person\nsentiment: 4\n---\n## Team Health\nprivate\n## Role\nCOO\n";
  const other = "---\ntype: person\nsentiment: 2\n---\n## Team Health\nkept\n";
  const gotOwn = publish.redactTextFor("30 - Resources/People/Jordan Reyes.md", own, cfg);
  assert.ok(!gotOwn.includes("sentiment: 4"));
  assert.ok(!gotOwn.includes("## Team Health"));
  assert.ok(gotOwn.includes("COO"));
  const gotOther = publish.redactTextFor("30 - Resources/People/Sam Patel.md", other, cfg);
  assert.ok(gotOther.includes("sentiment: 2"));
  assert.ok(gotOther.includes("## Team Health"));
});

test("the own note also loses Augusto Context and C-Level Relationship", () => {
  const cfg = {
    redact: {
      frontmatter_fields: [],
      section_prefixes: [],
      self_redact: {
        path: "30 - Resources/People/Riley Morgan.md",
        frontmatter_fields: ["sentiment", "satisfaction"],
        section_prefixes: ["Team Health", "Augusto Context", "C-Level Relationship"],
      },
    },
  };
  const own =
    "---\ntype: person\nsentiment: 2\n---\n## Team Health\nprivate morale\n## Augusto Context\n6% utilization, -$1,234\n" +
    "## C-Level Relationship\ncandid score\n## Role\nExecutive Assistant\n";
  const got = publish.redactTextFor("30 - Resources/People/Riley Morgan.md", own, cfg);
  for (const gone of ["sentiment: 2", "## Team Health", "## Augusto Context", "## C-Level Relationship", "6% utilization"]) {
    assert.ok(!got.includes(gone), gone);
  }
  assert.ok(got.includes("Executive Assistant"));
  // another note keeps all of it
  const other = "---\ntype: person\nsentiment: 4\n---\n## Team Health\nkept\n## Augusto Context\nkept too\n## C-Level Relationship\nkept as well\n";
  const keep = publish.redactTextFor("30 - Resources/People/Lee McGlown.md", other, cfg);
  for (const kept of ["sentiment: 4", "## Team Health", "## Augusto Context", "## C-Level Relationship"]) assert.ok(keep.includes(kept), kept);
});

test("arms-length self_redact does not double strip or error", () => {
  const both = { frontmatter_fields: ["sentiment", "satisfaction"], section_prefixes: ["Team Health", "Augusto Context", "C-Level Relationship"] };
  const cfg = { redact: { ...both, self_redact: { path: "30 - Resources/People/Casey.md", ...both } } };
  const own = "---\ntype: person\nsentiment: 3\n---\n## Team Health\nprivate\n## Augusto Context\nprivate too\n## Role\nContractor\n";
  const got = publish.redactTextFor("30 - Resources/People/Casey.md", own, cfg);
  for (const gone of ["sentiment: 3", "## Team Health", "## Augusto Context"]) assert.ok(!got.includes(gone), gone);
  assert.ok(got.includes("## Role") && got.includes("Contractor"));
});

// ---- clean refusals -------------------------------------------------------------

test("zero files refuses cleanly", () =>
  withTmp((d) => {
    const vault = path.join(d, "vault");
    const out = path.join(d, "out");
    makeVault(vault, { "30 - Resources/People/A.md": "a" });
    const io = captureIo();
    const rc = pub({ config: { output_dir: out, include: ["99 - Nowhere/*.md"], guard: { forbidden_patterns: ["NEVERSHARE"] } }, vaultRoot: vault, io });
    assert.equal(rc, 1);
    assert.ok(io.err().includes("zero files"));
    assert.ok(!fs.existsSync(out));
  }));

test("zero files in a dry run refuses cleanly", () =>
  withTmp((d) => {
    const vault = path.join(d, "vault");
    const out = path.join(d, "out");
    makeVault(vault, { "30 - Resources/People/A.md": "a" });
    const rc = pub({ config: { output_dir: out, include: ["99 - Nowhere/*.md"], guard: { forbidden_patterns: ["NEVERSHARE"] } }, vaultRoot: vault, dryRun: true, io: captureIo() });
    assert.equal(rc, 1);
    assert.ok(!fs.existsSync(out));
  }));

test("a missing output_dir refuses cleanly", () =>
  withTmp((d) => {
    const vault = path.join(d, "vault");
    makeVault(vault, { "30 - Resources/People/A.md": "a" });
    const io = captureIo();
    const rc = pub({ config: { include: ["30 - Resources/People/*.md"], guard: { forbidden_patterns: ["NEVERSHARE"] } }, vaultRoot: vault, io });
    assert.equal(rc, 1);
    assert.ok(io.err().includes("output_dir"));
  }));

test("an exception during sync leaves no staging dir", (t) =>
  withTmp((d) => {
    const vault = path.join(d, "vault");
    const out = path.join(d, "out");
    makeVault(vault, { "30 - Resources/Companies/A.md": "a" });
    // The recipient created a directory exactly where a published file must
    // land, so the copy fails.
    fs.mkdirSync(path.join(out, "30 - Resources", "Companies", "A.md"), { recursive: true });
    // Point the temp folder somewhere private so staging dirs are countable.
    const scratch = path.join(d, "scratch");
    fs.mkdirSync(scratch);
    const saved = { TMPDIR: process.env.TMPDIR, TEMP: process.env.TEMP, TMP: process.env.TMP };
    Object.assign(process.env, { TMPDIR: scratch, TEMP: scratch, TMP: scratch });
    t.after(() => {
      for (const [k, v] of Object.entries(saved)) {
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
      }
    });
    const cfg = { output_dir: out, include: ["30 - Resources/Companies/*.md"], guard: { forbidden_patterns: ["NEVERSHARE"] } };
    assert.throws(() => pub({ config: cfg, vaultRoot: vault, io: captureIo() }), (e) => ["EISDIR", "EPERM", "EACCES"].includes(e.code));
    assert.deepEqual(fs.readdirSync(scratch), []);
  }));

// ---- self_redact path must resolve -----------------------------------------------

const selfCfg = (out, p) => ({
  output_dir: out,
  include: ["30 - Resources/People/*.md"],
  redact: { frontmatter_fields: [], self_redact: { path: p, frontmatter_fields: ["sentiment"], section_prefixes: ["Team Health"] } },
  guard: { forbidden_patterns: ["NEVERSHARE"] },
});

test("a typo'd self_redact path refuses", () =>
  withTmp((d) => {
    const vault = path.join(d, "vault");
    const out = path.join(d, "out");
    makeVault(vault, { "30 - Resources/People/Jordan Reyes.md": "---\ntype: person\nsentiment: 4\n---\n## Team Health\nprivate\n" });
    const io = captureIo();
    assert.equal(pub({ config: selfCfg(out, "30 - Resources/People/Jordan Reyess.md"), vaultRoot: vault, io }), 1);
    assert.ok(!fs.existsSync(out));
    assert.ok(io.err().includes("is not among the resolved files"));
  }));

test("the correct self_redact path publishes and strips self", () =>
  withTmp((d) => {
    const vault = path.join(d, "vault");
    const out = path.join(d, "out");
    makeVault(vault, { "30 - Resources/People/Jordan Reyes.md": "---\ntype: person\nsentiment: 4\n---\n## Team Health\nprivate\n## Role\nCOO\n" });
    assert.equal(pub({ config: selfCfg(out, "30 - Resources/People/Jordan Reyes.md"), vaultRoot: vault, io: captureIo() }), 0);
    const text = readText(out, "30 - Resources/People/Jordan Reyes.md");
    assert.ok(!text.includes("sentiment: 4") && !text.includes("## Team Health"));
    assert.ok(text.includes("COO"));
  }));

// ---- output_dir inside the vault ----------------------------------------------------

const insideCfg = (outDir) => ({ output_dir: outDir, include: ["30 - Resources/Companies/*.md"], guard: { forbidden_patterns: ["NEVERSHARE"] } });

test("output_dir equal to the vault root refuses and leaves the source note alone", () =>
  withTmp((d) => {
    const vault = path.join(d, "vault");
    makeVault(vault, { "30 - Resources/Companies/A.md": "---\ntype: company\n---\nok\n" });
    const original = readText(vault, "30 - Resources/Companies/A.md");
    const io = captureIo();
    assert.equal(pub({ config: insideCfg(vault), vaultRoot: vault, io }), 1);
    assert.ok(io.err().includes("vault root"));
    assert.equal(readText(vault, "30 - Resources/Companies/A.md"), original);
  }));

test("output_dir nested inside the vault root refuses", () =>
  withTmp((d) => {
    const vault = path.join(d, "vault");
    makeVault(vault, { "30 - Resources/Companies/A.md": "a" });
    const nested = path.join(vault, "some", "nested", "share");
    assert.equal(pub({ config: insideCfg(nested), vaultRoot: vault, io: captureIo() }), 1);
    assert.ok(!fs.existsSync(nested));
  }));

test("output_dir reached through a symlink into the vault still refuses", { skip: process.platform === "win32" }, () =>
  withTmp((d) => {
    const vault = path.join(d, "vault");
    makeVault(vault, { "30 - Resources/Companies/A.md": "a" });
    fs.symlinkSync(vault, path.join(d, "alias"), "dir");
    assert.equal(pub({ config: insideCfg(path.join(d, "alias", "out")), vaultRoot: vault, io: captureIo() }), 1);
  }));

test("a sibling folder whose name starts with the vault's name is outside it", () =>
  withTmp((d) => {
    const vault = path.join(d, "vault");
    makeVault(vault, { "30 - Resources/Companies/A.md": "a" });
    assert.equal(pub({ config: insideCfg(path.join(d, "vault-shared")), vaultRoot: vault, io: captureIo() }), 0);
  }));

test("output_dir outside the vault still publishes", () =>
  withTmp((d) => {
    const vault = path.join(d, "vault");
    const out = path.join(d, "out");
    makeVault(vault, { "30 - Resources/Companies/A.md": "a" });
    assert.equal(pub({ config: insideCfg(out), vaultRoot: vault, io: captureIo() }), 0);
    assert.ok(fs.existsSync(path.join(out, "30 - Resources", "Companies", "A.md")));
  }));

// ---- ProfileError surfaces cleanly ------------------------------------------------------

test("a brain with no brain_walls.py returns 1 with REFUSING TO PUBLISH, not a stack trace", () =>
  withTmp((d) => {
    const vault = path.join(d, "vault");
    const out = path.join(d, "out");
    const configs = path.join(d, "configs");
    fs.mkdirSync(configs);
    makeVault(vault, { "30 - Resources/People/A.md": "a" });
    fs.writeFileSync(path.join(configs, "_library.yml"), "bundles:\n  augusto-people: {include: ['30 - Resources/People/*.md']}\npacks: {}\n");
    fs.writeFileSync(
      path.join(configs, "sam.yml"),
      `recipient: sam\nrelationship: insider\noutput_dir: ${out}\nbundles: [augusto-people]\nself_redact: 30 - Resources/People/Sam.md\n`,
    );
    const io = captureIo();
    assert.equal(pub({ configPath: path.join(configs, "sam.yml"), vaultRoot: vault, io }), 1);
    assert.ok(io.err().includes("REFUSING TO PUBLISH"));
    assert.ok(!fs.existsSync(out));
  }));

test("a brain_walls.py that holds code is a REFUSING TO PUBLISH too", () =>
  withTmp((d) => {
    const vault = path.join(d, "vault");
    const out = path.join(d, "out");
    const configs = path.join(d, "configs");
    fs.mkdirSync(configs);
    makeVault(vault, { "30 - Resources/People/A.md": "a" });
    fs.writeFileSync(path.join(configs, "_library.yml"), "bundles:\n  b: {include: ['30 - Resources/People/*.md']}\npacks: {}\n");
    fs.writeFileSync(path.join(configs, "brain_walls.py"), 'import os\nPATH_WALLS = ["x/"]\n');
    fs.writeFileSync(path.join(configs, "sam.yml"), `recipient: sam\nrelationship: family-principal\noutput_dir: ${out}\nbundles: [b]\n`);
    const io = captureIo();
    assert.equal(pub({ configPath: path.join(configs, "sam.yml"), vaultRoot: vault, io }), 1);
    assert.ok(io.err().includes("REFUSING TO PUBLISH"));
    assert.ok(io.err().includes("brain_walls.py:1:"));
    assert.ok(!fs.existsSync(out));
  }));

test("a missing library also returns 1", () =>
  withTmp((d) => {
    const vault = path.join(d, "vault");
    const out = path.join(d, "out");
    const configs = path.join(d, "configs");
    fs.mkdirSync(configs);
    makeVault(vault, { "30 - Resources/People/A.md": "a" });
    fs.writeFileSync(path.join(configs, "brain_walls.py"), "PATH_WALLS = []\nCONTENT_PATTERNS = []\nHOUSEHOLD_PATH_WALLS = []\nHOUSEHOLD_CONTENT_PATTERNS = []\n");
    fs.writeFileSync(
      path.join(configs, "sam.yml"),
      `recipient: sam\nrelationship: insider\noutput_dir: ${out}\nbundles: [augusto-people]\nself_redact: 30 - Resources/People/Sam.md\n`,
    );
    const io = captureIo();
    assert.equal(pub({ configPath: path.join(configs, "sam.yml"), vaultRoot: vault, io }), 1);
    assert.ok(io.err().includes("REFUSING TO PUBLISH"));
  }));

// ---- empty bundles fail loudly ---------------------------------------------------------------

const bundleCfg = (out) => ({
  output_dir: out,
  include: ["30 - Resources/People/*.md", "99 - Gone/*.md"],
  bundle_globs: { "augusto-people": ["30 - Resources/People/*.md"], "augusto-moved": ["99 - Gone/*.md"] },
  guard: { forbidden_patterns: ["NEVERSHARE"] },
});

test("publish refuses when a bundle resolves to nothing", () =>
  withTmp((d) => {
    const vault = path.join(d, "vault");
    const out = path.join(d, "out");
    makeVault(vault, { "30 - Resources/People/A.md": "a" });
    assert.equal(pub({ config: bundleCfg(out), vaultRoot: vault, io: captureIo() }), 1);
    assert.ok(!fs.existsSync(out), "nothing should publish on a bad bundle");
  }));

test("publish succeeds when every bundle has files", () =>
  withTmp((d) => {
    const vault = path.join(d, "vault");
    const out = path.join(d, "out");
    makeVault(vault, { "30 - Resources/People/A.md": "a" });
    const cfg = { output_dir: out, include: ["30 - Resources/People/*.md"], bundle_globs: { "augusto-people": ["30 - Resources/People/*.md"] }, guard: { forbidden_patterns: ["NEVERSHARE"] } };
    assert.equal(pub({ config: cfg, vaultRoot: vault, io: captureIo() }), 0);
  }));

test("publish refuses when a bundle is entirely excluded", () =>
  withTmp((d) => {
    const vault = path.join(d, "vault");
    const out = path.join(d, "out");
    makeVault(vault, { "30 - Resources/People/A.md": "a" });
    const cfg = {
      output_dir: out,
      include: ["30 - Resources/People/*.md"],
      exclude: ["30 - Resources/People/*.md"],
      bundle_globs: { "augusto-people": ["30 - Resources/People/*.md"] },
      guard: { forbidden_patterns: ["NEVERSHARE"] },
    };
    assert.equal(pub({ config: cfg, vaultRoot: vault, io: captureIo() }), 1);
    assert.ok(!fs.existsSync(out));
  }));

test("bundleCounts dedupes a file matched by two globs", () =>
  withTmp((d) => {
    const vault = path.join(d, "vault");
    makeVault(vault, { "30 - Resources/People/A.md": "a" });
    const cfg = { include: ["30 - Resources/People/*.md"], bundle_globs: { dup: ["30 - Resources/People/*.md", "30 - Resources/People/A.*"] } };
    assert.equal(publish.bundleCounts(vault, cfg).dup, 1);
  }));

test("a dry run with an empty bundle prints the per-bundle breakdown before refusing", () =>
  withTmp((d) => {
    const vault = path.join(d, "vault");
    const out = path.join(d, "out");
    makeVault(vault, { "30 - Resources/People/A.md": "a" });
    const io = captureIo();
    assert.equal(pub({ config: bundleCfg(out), vaultRoot: vault, dryRun: true, io }), 1);
    assert.ok(io.out().includes("[bundle]"));
    assert.ok(io.out().includes("augusto-people"));
    assert.ok(io.out().includes("augusto-moved"));
    assert.ok(io.err().includes("resolved to zero files"));
  }));

test("the dry-run report has the exact shape the owner sees", () =>
  withTmp((d) => {
    const vault = path.join(d, "vault");
    const out = path.join(d, "out");
    makeVault(vault, {
      "30 - Resources/Companies/A.md": "---\nclient_satisfaction: 4\n---\nx\n",
      "30 - Resources/Companies/B.md": "b",
    });
    const io = captureIo();
    assert.equal(pub({ config: baseCfg(out), vaultRoot: vault, dryRun: true, io }), 0);
    assert.equal(
      io.out(),
      "[dry-run] 2 files would publish; 1 redacted.\n" +
        "  + 30 - Resources/Companies/A.md (redacted)\n" +
        "  + 30 - Resources/Companies/B.md\n",
    );
  }));

test("a dry run reports a guard failure with the violation lines", () =>
  withTmp((d) => {
    const vault = path.join(d, "vault");
    const out = path.join(d, "out");
    makeVault(vault, { "30 - Resources/Companies/A.md": "NEVERSHARE" });
    const io = captureIo();
    const rc = pub({ config: { output_dir: out, include: ["30 - Resources/Companies/*.md"], guard: { forbidden_patterns: ["NEVERSHARE"] } }, vaultRoot: vault, dryRun: true, io });
    assert.equal(rc, 1);
    assert.ok(io.out().includes("[dry-run] GUARD WOULD FAIL on 1 violation(s):\n    content: 30 - Resources/Companies/A.md :: NEVERSHARE\n"));
  }));

test("main: argument errors exit 2 with a usage line", () => {
  const io = captureIo();
  assert.equal(publish.main(["--bogus"], io), 2);
  assert.ok(io.err().includes("unrecognized arguments"));
  const io2 = captureIo();
  assert.equal(publish.main([], io2), 2);
  assert.ok(io2.err().includes("--config"));
});

test("the output tree for a small share is byte-stable", () =>
  withTmp((d) => {
    const vault = path.join(d, "vault");
    const out = path.join(d, "out");
    makeVault(vault, { "30 - Resources/Companies/A.md": "---\nclient_satisfaction: 4\n---\nbody é\n" });
    pub({ config: baseCfg(out), vaultRoot: vault, brainName: 'Sam\'s "Brain"', io: captureIo() });
    const tree = readTree(out);
    assert.equal(tree["30 - Resources/Companies/A.md"].toString("utf8"), "---\n---\nbody é\n");
    assert.ok(tree["README-READ-ONLY.md"].toString("utf8").includes('the "Sam\'s "Brain"" vault'));
  }));

test("pyPathStr normalizes like str(Path(...))", () => {
  // Like Python's str(Path(...)), the result uses the platform's separator: \\ on Windows
  const sep = path.sep;
  assert.equal(publish.pyPathStr("/a//b/./c/"), ["", "a", "b", "c"].join(sep));
  assert.equal(publish.pyPathStr("./x"), "x");
  assert.equal(publish.pyPathStr(""), ".");
  assert.equal(publish.pyPathStr("a/../b"), ["a", "..", "b"].join(sep));
});
