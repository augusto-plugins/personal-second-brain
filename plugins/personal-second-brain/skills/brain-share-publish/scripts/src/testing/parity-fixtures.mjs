// Fixture brains and share scenarios for the engine parity run.
//
// Every scenario is plain data: files to lay down, a config, and steps to take.
// The parity script lays the same data down under the same path for each engine
// in turn, runs the steps, and diffs everything that came out: exit code,
// stdout, stderr, and every byte of the output tree. The scenarios are the
// ones the Python suites exercised, plus the places a port could drift:
// non-ASCII names, line endings, a BOM, ordering, symlinks, dotfiles, regex
// patterns, and refusals.
//
// {OUT} in any string is replaced with the output folder.
//
// A scenario with an `intended` field is one where the Node engine differs from
// the Python one on purpose (the 2.3.0 safety fixes). The parity script does not
// compare it byte for byte: it checks that the engines still differ, that the
// Python engine did what `python` says, and that Node's first reply matches
// `nodeStdout` (all patterns) with exit code `nodeRc`. `reason` is printed.

const GUARD_SIMPLE = { forbidden_patterns: ["NEVERSHARE"] };
const COMPANY = "30 - Resources/Companies";

/** Scenarios that call publish with an already-composed config. */
export const COMPOSED = [
  // ---- from the publish suite ------------------------------------------------
  {
    name: "clean publish redacts and writes preserving paths",
    vault: {
      [`${COMPANY}/A.md`]: "---\ntype: company\nclient_satisfaction: 4\n---\n## Client Satisfaction\nsecret\n## Firmographics\nok\n",
    },
    config: {
      output_dir: "{OUT}",
      include: [`${COMPANY}/*.md`],
      redact: { frontmatter_fields: ["client_satisfaction"], sections: ["Client Satisfaction"] },
      guard: { forbidden_patterns: ["client_satisfaction", "^## Client Satisfaction"], forbidden_path_fragments: ["10 - Areas/Me/Mental Health/"] },
    },
  },
  {
    name: "a guard failure publishes nothing",
    vault: {
      [`${COMPANY}/A.md`]: "---\ntype: company\n---\n## Firmographics\nok\n",
      [`${COMPANY}/Leak.md`]: "---\ntype: company\nclient_satisfaction: 2\n---\nverbatim quote\n",
    },
    config: {
      output_dir: "{OUT}",
      include: [`${COMPANY}/*.md`],
      redact: { frontmatter_fields: [], sections: [] },
      guard: { forbidden_patterns: ["client_satisfaction", "^## Client Satisfaction"], forbidden_path_fragments: ["10 - Areas/Me/Mental Health/"] },
    },
  },
  {
    name: "a dry run writes nothing",
    vault: { [`${COMPANY}/A.md`]: "---\ntype: company\nclient_satisfaction: 1\n---\nok\n", [`${COMPANY}/B.md`]: "b\n" },
    config: {
      output_dir: "{OUT}",
      include: [`${COMPANY}/*.md`],
      redact: { frontmatter_fields: ["client_satisfaction"] },
      guard: { forbidden_patterns: ["client_satisfaction"] },
    },
    steps: [{ op: "publish", dry_run: true }],
  },
  { name: "a missing guard block refuses", vault: { [`${COMPANY}/A.md`]: "ok" }, config: { output_dir: "{OUT}", include: [`${COMPANY}/*.md`] } },
  {
    name: "empty guard lists refuse",
    vault: { [`${COMPANY}/A.md`]: "ok" },
    config: { output_dir: "{OUT}", include: [`${COMPANY}/*.md`], guard: { forbidden_patterns: [], forbidden_path_fragments: [] } },
  },
  {
    name: "zero files refuses",
    vault: { "30 - Resources/People/A.md": "a" },
    config: { output_dir: "{OUT}", include: ["99 - Nowhere/*.md"], guard: GUARD_SIMPLE },
    steps: [{ op: "publish" }, { op: "publish", dry_run: true }],
  },
  {
    name: "a missing output_dir refuses",
    vault: { "30 - Resources/People/A.md": "a" },
    config: { include: ["30 - Resources/People/*.md"], guard: GUARD_SIMPLE },
  },
  {
    name: "weekly_reviews_keep zero keeps none",
    vault: { "40 - Archive/Weekly Reviews/2026-W28.md": "mid", "40 - Archive/Weekly Reviews/2026-W29.md": "new" },
    config: { output_dir: "{OUT}", include: ["40 - Archive/Weekly Reviews/*.md"], weekly_reviews_keep: 0, guard: GUARD_SIMPLE },
  },
  {
    name: "weekly_reviews_keep keeps the newest by name",
    vault: Object.fromEntries(Array.from({ length: 6 }, (_, i) => [`40 - Archive/Weekly Reviews/2026-W2${i}.md`, `week ${i}\n`])),
    config: { output_dir: "{OUT}", include: ["40 - Archive/Weekly Reviews/*.md"], weekly_reviews_keep: 3, guard: GUARD_SIMPLE },
    steps: [{ op: "publish", dry_run: true }, { op: "publish" }],
  },
  {
    name: "self_redact path typo refuses",
    vault: { "30 - Resources/People/Jordan Reyes.md": "---\ntype: person\nsentiment: 4\n---\n## Team Health\nprivate\n" },
    config: {
      output_dir: "{OUT}",
      include: ["30 - Resources/People/*.md"],
      redact: { frontmatter_fields: [], self_redact: { path: "30 - Resources/People/Jordan Reyess.md", frontmatter_fields: ["sentiment"], section_prefixes: ["Team Health"] } },
      guard: GUARD_SIMPLE,
    },
  },
  {
    name: "self_redact strips only the named note",
    vault: {
      "30 - Resources/People/Jordan Reyes.md": "---\ntype: person\nsentiment: 4\n---\n## Team Health\nprivate\n## Role\nCOO\n",
      "30 - Resources/People/Sam.md": "---\ntype: person\nsentiment: 2\n---\n## Team Health\nkept\n## Augusto Context\nkept\n",
    },
    config: {
      output_dir: "{OUT}",
      include: ["30 - Resources/People/*.md"],
      redact: { frontmatter_fields: [], section_prefixes: [], self_redact: { path: "30 - Resources/People/Jordan Reyes.md", frontmatter_fields: ["sentiment"], section_prefixes: ["Team Health", "Augusto Context"] } },
      guard: GUARD_SIMPLE,
    },
    steps: [{ op: "publish", dry_run: true }, { op: "publish" }],
  },
  {
    name: "redaction with sections and tracker_personal_sections",
    vault: {
      [`${COMPANY}/A.md`]: "---\ntype: company\nclient_satisfaction: 4\nsentiment: 1\n---\n## Firmographics\nkept\n## Client Satisfaction\nsecret\n### sub\nmore\n## Team Health\nsecret too\n# New H1\nkept\n",
      "10 - Areas/Action List.md": "## Today\nwork item\n## Personal\ndentist\n### nested\nx\n## Later\nlater\n",
    },
    config: {
      output_dir: "{OUT}",
      include: [`${COMPANY}/*.md`, "10 - Areas/Action List.md"],
      redact: {
        frontmatter_fields: ["client_satisfaction", "sentiment"],
        sections: ["Client Satisfaction", "Team Health"],
        section_prefixes: ["Nothing"],
        tracker_personal_sections: { files: ["10 - Areas/Action List.md"], titles: ["Personal"] },
      },
      guard: GUARD_SIMPLE,
    },
    steps: [{ op: "publish", dry_run: true }, { op: "publish" }],
  },
  {
    name: "output_dir equal to the vault root refuses",
    vault: { [`${COMPANY}/A.md`]: "---\ntype: company\n---\nok\n" },
    config: { output_dir: "{VAULT}", include: [`${COMPANY}/*.md`], guard: GUARD_SIMPLE },
  },
  {
    name: "output_dir nested in the vault refuses",
    vault: { [`${COMPANY}/A.md`]: "a" },
    config: { output_dir: "{VAULT}/some/nested/share", include: [`${COMPANY}/*.md`], guard: GUARD_SIMPLE },
  },
  {
    name: "output_dir outside the vault publishes",
    vault: { [`${COMPANY}/A.md`]: "a" },
    config: { output_dir: "{OUT}", include: [`${COMPANY}/*.md`], guard: GUARD_SIMPLE },
  },
  {
    name: "a bundle that resolves to nothing refuses, in a dry run with the breakdown",
    vault: { "30 - Resources/People/A.md": "a" },
    config: {
      output_dir: "{OUT}",
      include: ["30 - Resources/People/*.md", "99 - Gone/*.md"],
      bundle_globs: { "augusto-people": ["30 - Resources/People/*.md"], "augusto-moved": ["99 - Gone/*.md"] },
      guard: GUARD_SIMPLE,
    },
    steps: [{ op: "publish", dry_run: true }, { op: "publish" }],
  },
  {
    name: "a bundle entirely excluded refuses",
    vault: { "30 - Resources/People/A.md": "a" },
    config: {
      output_dir: "{OUT}",
      include: ["30 - Resources/People/*.md"],
      exclude: ["30 - Resources/People/*.md"],
      bundle_globs: { "augusto-people": ["30 - Resources/People/*.md"] },
      guard: GUARD_SIMPLE,
    },
  },
  {
    name: "a refresh leaves recipient files, removes stale ones, overwrites edits, and survives a guard failure",
    vault: { [`${COMPANY}/A.md`]: "a\n", [`${COMPANY}/B.md`]: "b\n" },
    config: { output_dir: "{OUT}", include: [`${COMPANY}/*.md`], guard: GUARD_SIMPLE },
    steps: [
      { op: "publish" },
      { op: "write_out", rel: "My Notes.md", text: "mine" },
      { op: "write_out", rel: "Review/Playbook Snapshot.md", text: "snap" },
      { op: "write_out", rel: `${COMPANY}/Mine.md`, text: "mine" },
      { op: "write_out", rel: `${COMPANY}/A.md`, text: "tampered" },
      { op: "publish" },
      { op: "rm_vault", rel: `${COMPANY}/B.md` },
      { op: "publish" },
      { op: "write_vault", rel: `${COMPANY}/A.md`, text: "NEVERSHARE" },
      { op: "publish" },
      { op: "publish", dry_run: true },
    ],
  },
  {
    name: "a recipient directory where a published file must land stops the publish",
    vault: { [`${COMPANY}/A.md`]: "a\n" },
    config: { output_dir: "{OUT}", include: [`${COMPANY}/*.md`], guard: GUARD_SIMPLE },
    steps: [{ op: "mkdir_out", rel: `${COMPANY}/A.md` }, { op: "publish" }],
  },
  // ---- from the connect-manifest suite ----------------------------------------
  ...[true, false, undefined].map((manifest) => ({
    name: `manifest ${manifest === undefined ? "absent" : manifest}: publish and dry run`,
    vault: { "Docs/a.md": "---\nsentiment: 4\n---\nbody\n", "Docs/sub/b.md": "plain\n" },
    config: {
      include: ["Docs/**/*.md"],
      bundle_globs: { alpha: ["Docs/**/*.md"], beta: ["Docs/a.md"] },
      output_dir: "{OUT}",
      ...(manifest === undefined ? {} : { manifest }),
      share_name: "sam",
      redact: { frontmatter_fields: ["sentiment"], section_prefixes: ["Team Health"] },
      guard: { forbidden_patterns: ["^sentiment:"], forbidden_path_fragments: ["Private/"] },
    },
    steps: [{ op: "publish", dry_run: true, brain_name: "Test Brain", config_path: "/x/sam.yml" }, { op: "publish", brain_name: "Test Brain", config_path: "/x/sam.yml" }],
  })),
  {
    name: "manifest toggled off removes the generated files; recipient files survive",
    vault: { "Docs/a.md": "body\n" },
    config: { include: ["Docs/**/*.md"], bundle_globs: { alpha: ["Docs/**/*.md"] }, output_dir: "{OUT}", manifest: true, guard: { forbidden_patterns: ["^sentiment:"] } },
    steps: [
      { op: "publish" },
      { op: "write_out", rel: "my-notes.md", text: "recipient's own file" },
      { op: "publish" },
      { op: "set_config", patch: { manifest: false } },
      { op: "publish" },
    ],
  },
  {
    name: "a note named _index.md collides with the manifest",
    vault: { "_index.md": "hand-written root index\n" },
    config: { include: ["*.md"], output_dir: "{OUT}", manifest: true, guard: GUARD_SIMPLE },
    steps: [{ op: "publish" }, { op: "publish", dry_run: true }],
  },
  {
    name: "a note named _index.md is fine without the manifest",
    vault: { "_index.md": "hand-written root index\n" },
    config: { include: ["*.md"], output_dir: "{OUT}", guard: GUARD_SIMPLE },
  },
  {
    name: "a note named brain-connect-manifest.json collides with the manifest",
    vault: { "brain-connect-manifest.json": "{}" },
    config: { include: ["*.json"], output_dir: "{OUT}", manifest: true, guard: GUARD_SIMPLE },
  },
  // ---- the places a port can drift --------------------------------------------
  {
    name: "non-ASCII names, content and brain name",
    vault: {
      "Docs/café.md": "naïve — dash\n",
      "Docs/日本語.md": "本文\n",
      "Docs/😀 emoji.md": "\u{1F600}\n",
      "Docs/Zoë/notes.md": "x\n",
    },
    config: { include: ["Docs/**/*.md"], bundle_globs: { "pé": ["Docs/**/*.md"] }, output_dir: "{OUT}", manifest: true, share_name: "zoë", guard: GUARD_SIMPLE },
    steps: [{ op: "publish", dry_run: true, brain_name: "Zoë's \"Brain\"" }, { op: "publish", brain_name: "Zoë's \"Brain\"" }],
  },
  {
    name: "CRLF, lone CR and a BOM are read as Python text",
    vault: {
      "a.md": { text: "---\r\nsentiment: 4\r\nkeep: 1\r\n---\r\nline1\r\nline2\rline3\r\n## Team Health\r\nsecret\r\n## End\r\nok\r\n" },
      "b.md": { b64: Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from("---\nsentiment: 1\n---\nbom body\n")]).toString("base64") },
    },
    config: {
      include: ["*.md"],
      output_dir: "{OUT}",
      manifest: true,
      redact: { frontmatter_fields: ["sentiment"], section_prefixes: ["Team Health"] },
      guard: { forbidden_patterns: ["^sentiment:", "^## Team Health$"] },
    },
    steps: [{ op: "publish", dry_run: true }, { op: "publish" }],
  },
  {
    name: "a file that is not valid UTF-8 stops the publish with nothing written",
    intended: {
      reason: "binary and non-UTF-8 files are skipped and listed under 'Skipped: not text' instead of crashing the publish",
      python: "crashes",
      nodeRc: 0,
      nodeStdout: [/1 files would publish/, /Skipped: not text \(1\)\n  - bad\.md\n/],
    },
    vault: { "a.md": "fine\n", "bad.md": { b64: Buffer.from([0x61, 0xff, 0x62, 0x0a]).toString("base64") } },
    config: { include: ["*.md"], output_dir: "{OUT}", guard: GUARD_SIMPLE },
    steps: [{ op: "publish", dry_run: true }, { op: "publish" }],
  },
  {
    name: "files order by path segment, not by string",
    vault: { "a-b/c.md": "1\n", "a/b.md": "2\n", "a/a.md": "3\n", "B/z.md": "4\n", "a b/x.md": "5\n", "a_b/y.md": "6\n", "é/z.md": "7\n", "\uffee/z.md": "8\n", "\u{10000}/z.md": "9\n" },
    config: { include: ["**/*.md"], bundle_globs: { all: ["**/*.md"] }, output_dir: "{OUT}", manifest: true, guard: GUARD_SIMPLE },
    steps: [{ op: "publish", dry_run: true }, { op: "publish" }],
  },
  {
    name: "frontmatter keys and fences with Unicode whitespace",
    vault: {
      "a.md": "---\n\u00a0sentiment\u3000: 3\nkeep: 1\n\tsentiment : 4\n---\nbody\n",
      "b.md": "---  \nsentiment: 3\n---\nbody\n",
      "c.md": "\x1c---\x1c\nsentiment: 3\n---\nbody\n",
      "d.md": "\u200b---\nsentiment: 3\n---\nbody\n",
    },
    config: { include: ["*.md"], output_dir: "{OUT}", redact: { frontmatter_fields: ["sentiment"] }, guard: { forbidden_patterns: ["^[ \\t\\u00a0]*sentiment"] } },
    steps: [{ op: "publish", dry_run: true }, { op: "publish" }],
  },
  {
    name: "section titles with trailing whitespace and prefixes",
    vault: { "a.md": "## Team Health  \nx\n## Team Healthy\ny\n##  Team Health\nz\n## Notes\nok\n" },
    config: { include: ["*.md"], output_dir: "{OUT}", redact: { sections: ["Team Health"], section_prefixes: ["Team Healthy"] }, guard: { forbidden_patterns: ["^## Team Health"] } },
    steps: [{ op: "publish", dry_run: true }, { op: "publish" }],
  },
  ...[
    ["a word boundary", "\\bHELOC\\b", "a HELOC here\n", "SHELOCK\n"],
    ["case-insensitive", "(?i)secret", "a SeCrEt\n", "nothing\n"],
    ["anchored $", "done$", "all done\nmore\n", "done soon\n"],
    ["Unicode word class", "^\\w+$", "café\n", "caf é\n"],
    ["dot and carriage return", "a.b", "a\rb\n", "a\nb\n"],
    ["a class with escapes", "[\\d\\-x]+", "no digits", "abc 12\n"],
    ["a named group", "(?P<n>ab)(?P=n)", "abab\n", "abba\n"],
    ["a lookbehind", "(?<=PIN: )\\d{4}", "PIN: 1234\n", "PIN 1234\n"],
    ["a lazy quantifier and braces", "a{2,3}?b", "aaab\n", "ab\n"],
    ["verbose mode", "(?x) sec ret # comment", "secret\n", "sec ret\n"],
    ["astral zero-width", "^\\s*$", "text \u{1F600}\n", "text\n\n"],
  ].map(([what, pattern, hit, miss]) => ({
    name: `guard pattern: ${what}`,
    vault: { "hit.md": hit, "miss.md": miss, "plain.md": "plain\n" },
    config: { include: ["*.md"], output_dir: "{OUT}", guard: { forbidden_patterns: [pattern] } },
    steps: [{ op: "publish", dry_run: true }, { op: "publish" }],
  })),
  {
    name: "path fragments in every case, and a binary file in a walled folder",
    intended: {
      reason: "the PDF is skipped and listed under 'Skipped: not text' instead of crashing; the walled notes still fail the guard",
      python: "crashes",
      nodeRc: 1,
      nodeStdout: [/Skipped: not text \(1\)\n  - 10 - Areas\/Me\/Mental Health\/chart\.pdf\n/, /GUARD WOULD FAIL/],
    },
    vault: {
      "10 - Areas/HOUSEHOLD FINANCES/statement.md": "x\n",
      "10 - Areas/Me/Mental Health/log.md": "x\n",
      "10 - Areas/ok/fine.md": "x\n",
      "10 - Areas/Me/Mental Health/chart.pdf": { b64: Buffer.from([0x25, 0x50, 0xff, 0xd8]).toString("base64") },
    },
    config: {
      include: ["10 - Areas/**/*"],
      output_dir: "{OUT}",
      guard: { forbidden_patterns: ["NEVERSHARE"], forbidden_path_fragments: ["10 - Areas/Me/Mental Health/", "10 - Areas/Household Finances/"] },
    },
    steps: [{ op: "publish", dry_run: true }, { op: "publish" }],
  },
  {
    name: "globs: dotfiles, deep paths, excludes, character classes, question marks",
    vault: {
      "Docs/.hidden.md": "h\n",
      "Docs/a1.md": "1\n",
      "Docs/a2.md": "2\n",
      "Docs/ab.md": "3\n",
      "Docs/deep/er/est/n.md": "4\n",
      "Docs/Tmp/skip.md": "5\n",
      "Docs/x[1]/y.md": "6\n",
      "top.md": "7\n",
    },
    config: {
      include: ["Docs/*.md", "Docs/a?.md", "Docs/[ab]*.md", "Docs/**/n.md", "Docs/x[[]1]/y.md", "*.md"],
      exclude: ["Docs/Tmp/**/*", "Docs/ab.md"],
      output_dir: "{OUT}",
      guard: GUARD_SIMPLE,
    },
    steps: [{ op: "publish", dry_run: true }, { op: "publish" }],
  },
  {
    name: "symlinks: a double star does not follow a linked folder, a literal segment does",
    intended: {
      reason: "no link is ever followed, whatever the globs say: linked files and folders are left out and listed under 'Skipped: links'",
      python: "publishes",
      nodeRc: 0,
      nodeStdout: [/2 files would publish/, /Skipped: links \(2\)\n  - Docs\/alias\n  - linked\n/],
    },
    vault: { "real/x.md": "x\n", "Docs/a.md": "a\n" },
    links: { "linked": "{OUTSIDE}", "Docs/alias": "{VAULT}/real" },
    outside: { "y.md": "y\n" },
    config: { include: ["**/*.md", "linked/*.md", "Docs/alias/*.md"], output_dir: "{OUT}", guard: GUARD_SIMPLE },
    steps: [{ op: "publish", dry_run: true }],
  },
];

const brainYml = (extra = "") => `brain: "Test Brain"\nroot: "."\nconfigs: ".claude/shared-brain"\ndefault_config: "sam.yml"\n${extra}`;

const LIBRARY = `bundles:
  docs:
    include:
      - "Docs/**/*.md"
  people:
    include:
      - "People/*.md"
  weekly:
    include:
      - "Weekly/*.md"
    weekly_reviews_keep: 2
packs:
  strip-morale:
    frontmatter_fields: [sentiment]
    section_prefixes: ["Team Health"]
  strip-client-satisfaction:
    frontmatter_fields: [client_satisfaction]
    section_prefixes: ["Client Satisfaction"]
  strip-augusto-context:
    section_prefixes: ["Augusto Context"]
clearances:
  sam: arms-length
  jordan: insider
  hayden: family-principal
`;

const WALLS = 'PATH_WALLS = ["Private/"]\nCONTENT_PATTERNS = ["\\\\[secret\\\\]"]\nHOUSEHOLD_PATH_WALLS = []\nHOUSEHOLD_CONTENT_PATTERNS = []\n';

const NOTES = {
  "Docs/A.md": "---\nsentiment: 4\nclient_satisfaction: 5\n---\n# A\n\nbody\n## Client Satisfaction\nsecret\n",
  "Docs/Sam.md": "---\nsentiment: 2\n---\n# Sam\n\nabout sam\n## Team Health\nprivate\n## Role\nx\n",
  "Docs/café.md": "naïve\n",
  "People/Jordan.md": "---\nsentiment: 3\n---\n## Team Health\nx\n## Augusto Context\ny\n",
  "People/Sam.md": "---\nsentiment: 1\n---\n## Team Health\nx\n",
  "Weekly/2026-W20.md": "w20\n",
  "Weekly/2026-W21.md": "w21\n",
  "Weekly/2026-W22.md": "w22\n",
};

const SAM = `recipient: sam
relationship: arms-length
bundles: [docs]
packs: [strip-morale, strip-client-satisfaction, strip-augusto-context]
self_redact: "Docs/Sam.md"
output_dir: "{OUT}"
`;

const base = (over = {}) => ({
  ".claude/brain.yml": brainYml(),
  ".claude/shared-brain/_library.yml": LIBRARY,
  ".claude/shared-brain/brain_walls.py": WALLS,
  ".claude/shared-brain/sam.yml": SAM,
  ...NOTES,
  ...over,
});

const publishBoth = [{ op: "cli", args: ["--dry-run"] }, { op: "cli", args: [] }];

/** Full brains, run through the publish entry the launcher runs. */
export const BRAINS = [
  { name: "the bridge fixture brain", files: base(), steps: publishBoth },
  {
    name: "default packs when none are named, with the manifest on",
    files: base({
      ".claude/shared-brain/sam.yml": 'recipient: sam\nrelationship: arms-length\nbundles: [docs]\nself_redact: "Docs/Sam.md"\nmanifest: true\noutput_dir: "{OUT}"\n',
    }),
    steps: publishBoth,
  },
  {
    name: "an insider with self_redact over the people bundle",
    files: base({
      ".claude/shared-brain/jordan.yml": 'recipient: jordan\nrelationship: insider\nbundles: [people]\nself_redact: "People/Jordan.md"\noutput_dir: "{OUT}"\n',
    }),
    config: "jordan.yml",
    steps: publishBoth,
  },
  {
    name: "a topic share over an audience",
    files: base({
      ".claude/shared-brain/team.yml": 'topic: team\naudience: [sam, jordan]\nbundles: [docs]\noutput_dir: "{OUT}"\n',
    }),
    config: "team.yml",
    steps: publishBoth,
  },
  {
    name: "a topic that declares packs is refused",
    files: base({
      ".claude/shared-brain/team.yml": 'topic: team\naudience: [jordan]\npacks: []\nbundles: [docs]\noutput_dir: "{OUT}"\n',
    }),
    config: "team.yml",
    steps: [{ op: "cli", args: [] }],
  },
  {
    name: "a flat family-principal config",
    files: base({
      ".claude/shared-brain/hayden.yml": 'recipient: hayden\nrelationship: family-principal\ninclude: ["Docs/*.md"]\nexclude: ["Docs/A.md"]\noutput_dir: "{OUT}"\n',
    }),
    config: "hayden.yml",
    steps: publishBoth,
  },
  {
    name: "an include that reaches a walled path is refused",
    files: base({
      ".claude/shared-brain/hayden.yml": 'recipient: hayden\nrelationship: family-principal\ninclude: ["Private/*.md"]\noutput_dir: "{OUT}"\n',
      "Private/x.md": "x\n",
    }),
    config: "hayden.yml",
    steps: [{ op: "cli", args: [] }],
  },
  {
    name: "a weekly bundle that keeps two",
    files: base({
      ".claude/shared-brain/wk.yml": 'recipient: hayden\nrelationship: family-principal\nbundles: [weekly]\noutput_dir: "{OUT}"\n',
    }),
    config: "wk.yml",
    steps: publishBoth,
  },
  {
    name: "a walls hit in the content stops the publish",
    files: base({ "Docs/Leak.md": "has [secret] inside\n" }),
    steps: publishBoth,
  },
  {
    name: "a note under a walled folder stops the publish",
    files: base({
      ".claude/shared-brain/sam.yml": SAM.replace("bundles: [docs]", "bundles: [docs]\nextra_include: [\"Docs/**/*.md\"]"),
      "Docs/Medical/chart.md": "x\n",
    }),
    steps: publishBoth,
  },
  { name: "no brain_walls.py", files: base({ ".claude/shared-brain/brain_walls.py": undefined }), steps: [{ op: "cli", args: [] }] },
  {
    name: "an empty brain_walls.py",
    files: base({ ".claude/shared-brain/brain_walls.py": "PATH_WALLS = []\nCONTENT_PATTERNS = []\n" }),
    steps: [{ op: "cli", args: [] }],
  },
  {
    name: "an unknown relationship",
    files: base({ ".claude/shared-brain/sam.yml": SAM.replace("arms-length", "pen-pal") }),
    steps: [{ op: "cli", args: [] }],
  },
  {
    name: "an internal recipient with no self_redact",
    files: base({ ".claude/shared-brain/sam.yml": SAM.replace('self_redact: "Docs/Sam.md"\n', "") }),
    steps: [{ op: "cli", args: [] }],
  },
  {
    name: "a library with no clearance for an audience member",
    files: base({ ".claude/shared-brain/team.yml": 'topic: team\naudience: [nobody]\nbundles: [docs]\noutput_dir: "{OUT}"\n' }),
    config: "team.yml",
    steps: [{ op: "cli", args: [] }],
  },
  {
    name: "YAML spellings: manifest yes, a quoted no, numbers",
    files: base({
      ".claude/shared-brain/sam.yml": SAM + "manifest: yes\nrefresh_every: 12h\n",
      ".claude/shared-brain/hayden.yml": 'recipient: hayden\nrelationship: family-principal\nbundles: [weekly]\nmanifest: "no"\noutput_dir: "{OUT}"\n',
    }),
    steps: publishBoth,
  },
  {
    name: "a relative output_dir resolves against the working directory",
    files: base({ ".claude/shared-brain/sam.yml": SAM.replace('"{OUT}"', "relative-out") }),
    steps: publishBoth,
  },
  {
    name: "a null packs key stops the publish",
    files: base({ ".claude/shared-brain/sam.yml": SAM.replace(/packs: .*\n/, "packs:\n") }),
    steps: [{ op: "cli", args: [] }],
  },
  {
    name: "a null exclude key stops the publish",
    files: base({ ".claude/shared-brain/hayden.yml": 'recipient: hayden\nrelationship: family-principal\ninclude: ["Docs/*.md"]\nexclude:\noutput_dir: "{OUT}"\n' }),
    config: "hayden.yml",
    steps: [{ op: "cli", args: [] }],
  },
  {
    name: "include written as a string is read character by character, and matches nothing",
    files: base({ ".claude/shared-brain/hayden.yml": 'recipient: hayden\nrelationship: family-principal\ninclude: "Docs/*.md"\noutput_dir: "{OUT}"\n' }),
    config: "hayden.yml",
    steps: [{ op: "cli", args: [] }],
  },
  {
    name: "duplicate keys: the last wins",
    files: base({ ".claude/shared-brain/sam.yml": SAM + 'output_dir: "{OUT}"\nbundles: [docs]\nbundles: [people]\n' }),
    steps: [{ op: "cli", args: ["--dry-run"] }],
  },
  // brain_walls.py, in the forms a person might write by hand: the Node reader
  // must see exactly the lists Python's import saw.
  ...[
    ["single quotes, raw strings and trailing commas", "PATH_WALLS = ['Private/',]\nCONTENT_PATTERNS = [r'\\[secret\\]', r\"HELOC\",]\nHOUSEHOLD_PATH_WALLS = []\nHOUSEHOLD_CONTENT_PATTERNS = []\n"],
    ["lists across lines with comments", "# walls\nPATH_WALLS = [\n    \"Private/\",  # why\n    # another\n    \"Docs/Medical/\",\n]\nCONTENT_PATTERNS = [\n    r\"\\[secret\\]\",\n]\n"],
    ["escapes in ordinary strings", 'PATH_WALLS = ["Private/", "caf\\u00e9/", "tab\\there/"]\nCONTENT_PATTERNS = ["\\\\[secret\\\\]", "\\x48ELOC"]\n'],
    ["a module docstring", '"""This brain\'s walls.\n\nWritten by hand, with "quotes" and a \\\\ backslash.\n"""\n\nPATH_WALLS = ["Private/"]\nCONTENT_PATTERNS = ["\\\\[secret\\\\]"]\n'],
    ["CRLF line endings", 'PATH_WALLS = ["Private/"]\r\nCONTENT_PATTERNS = ["\\\\[secret\\\\]"]\r\n'],
    ["household walls only for this tier", 'PATH_WALLS = []\nCONTENT_PATTERNS = []\nHOUSEHOLD_PATH_WALLS = ["Docs/Medical/"]\nHOUSEHOLD_CONTENT_PATTERNS = ["\\\\[secret\\\\]"]\n'],
  ].map(([what, walls]) => ({
    name: `brain_walls.py: ${what}`,
    files: base({ ".claude/shared-brain/brain_walls.py": walls, "Docs/Leak.md": "has [secret] and HELOC\n", "Docs/Medical/chart.md": "x\n" }),
    steps: publishBoth,
  })),
];

/** What the walls reader refuses that the interpreter would have run. These
 *  are the only intended differences, and the parity script checks the
 *  difference is a refusal, never a publish. */
export const NODE_REFUSES_WALLS = [
  { name: "an import in brain_walls.py", walls: 'import os\nPATH_WALLS = ["Private/"]\nCONTENT_PATTERNS = ["ZZZNEVER"]\n' },
  { name: "a computed list in brain_walls.py", walls: 'PATH_WALLS = ["Private/"] + ["Other/"]\nCONTENT_PATTERNS = ["ZZZNEVER"]\n' },
  { name: "an f-string in brain_walls.py", walls: 'X = 1\nPATH_WALLS = [f"Private/"]\nCONTENT_PATTERNS = ["ZZZNEVER"]\n' },
  { name: "a tuple in brain_walls.py", walls: 'PATH_WALLS = ("Private/",)\nCONTENT_PATTERNS = ["ZZZNEVER"]\n' },
];

const call = (name, args = {}) => ({ name, args });

/** Tool sequences over the real stdio server. */
export const MCP = [
  {
    name: "status, dry run, publish, refresh, status",
    files: base(),
    calls: [
      call("status", { vault_path: "{VAULT}" }),
      call("dry_run", { config: "sam.yml" }),
      call("publish", { config: "sam.yml", preview_token: "$TOKEN" }),
      call("refresh_due"),
      call("status"),
    ],
  },
  {
    name: "a stale token, a missing token, an unknown config, traversal",
    files: base(),
    calls: [
      call("status", { vault_path: "{VAULT}" }),
      call("dry_run", { config: "sam.yml" }),
      call("publish", { config: "sam.yml", preview_token: "wrong" }),
      call("publish", { config: "sam.yml" }),
      call("publish", {}),
      call("dry_run", {}),
      call("dry_run", { config: "../rogue.yml" }),
      call("dry_run", { config: "nobody.yml" }),
      call("nope"),
    ],
  },
  {
    name: "a guard failure through the server",
    files: base({ "Docs/Leak.md": "[secret]\n" }),
    calls: [call("status", { vault_path: "{VAULT}" }), call("dry_run", { config: "sam.yml" })],
  },
  {
    name: "write_walls creates and appends, write_share_config writes and refuses",
    files: { ".claude/brain.yml": brainYml(), ...NOTES },
    calls: [
      call("status", { vault_path: "{VAULT}" }),
      call("write_walls", { path_walls: ["Private/", "10 - Areas/Me/"], content_patterns: ["\\[secret\\]", "caf\u00e9 \u65e5\u672c"], household_path_walls: [] }),
      call("write_walls", { path_walls: ["Private/", "Other/"], household_content_patterns: ["HELOC"] }),
      call("write_walls", {}),
      call("write_share_config", { filename: "_library.yml", yaml_text: LIBRARY }),
      call("write_share_config", { filename: "sam.yml", yaml_text: SAM }),
      call("write_share_config", { filename: "sam.yml", yaml_text: SAM }),
      call("write_share_config", { filename: "sam.yml", yaml_text: SAM + "refresh_every: 12h\n", amend: true }),
      call("write_share_config", { filename: "team.yml", yaml_text: "topic: t\naudience: [sam]\npacks: []\n" }),
      call("write_share_config", { filename: "../x.yml", yaml_text: "a: 1\n" }),
      call("write_share_config", { filename: "x.yaml", yaml_text: "a: 1\n" }),
      call("write_share_config", { filename: "bad.yml", yaml_text: "a: [unclosed\n" }),
      call("write_share_config", { filename: "list.yml", yaml_text: "- a\n- b\n" }),
      call("dry_run", { config: "sam.yml" }),
    ],
  },
  {
    name: "a manifest share through the server",
    files: base({ ".claude/shared-brain/sam.yml": SAM + "manifest: true\n" }),
    calls: [
      call("status", { vault_path: "{VAULT}" }),
      call("dry_run", { config: "sam" }),
      call("publish", { config: "sam", preview_token: "$TOKEN" }),
    ],
  },
  {
    name: "status when the output folder does not exist",
    files: base({ ".claude/shared-brain/sam.yml": SAM.replace('"{OUT}"', '"{OUT}/not/mounted/yet"') }),
    calls: [call("status", { vault_path: "{VAULT}" })],
  },
  {
    name: "a broken share and a good one in the same status",
    files: base({ ".claude/shared-brain/broken.yml": "recipient: x\nbundles: [nonexistent]\noutput_dir: /tmp/o\nrelationship: arms-length\n", ".claude/shared-brain/bad-yaml.yml": "recipient: [broken\n" }),
    calls: [call("status", { vault_path: "{VAULT}" }), call("refresh_due")],
  },
];
