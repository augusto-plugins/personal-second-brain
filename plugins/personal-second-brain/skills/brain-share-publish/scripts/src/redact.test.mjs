import test from "node:test";
import assert from "node:assert/strict";
import * as redact from "./redact.mjs";

test("strips listed frontmatter fields and keeps the others", () => {
  const text =
    "---\ntype: company\nrelationship: client\nclient_satisfaction: 4\n" +
    "client_satisfaction_updated: 2026-07-22\nrelated: [\"[[Harborline AI Partnership]]\"]\n---\n\n" +
    "Body mentions client_satisfaction in prose, untouched.\n";
  const out = redact.stripFrontmatterFields(text, ["client_satisfaction", "client_satisfaction_updated"]);
  assert.ok(!out.includes("client_satisfaction: 4"));
  assert.ok(!out.includes("client_satisfaction_updated:"));
  assert.ok(out.includes("type: company"));
  assert.ok(out.includes("relationship: client"));
  assert.ok(out.includes("Body mentions client_satisfaction in prose"));
});

test("no frontmatter is a no-op", () => {
  const text = "# Title\n\nsentiment: not really frontmatter\n";
  assert.equal(redact.stripFrontmatterFields(text, ["sentiment"]), text);
});

test("empty fields is a no-op", () => {
  const text = "---\ntype: note\n---\nbody\n";
  assert.equal(redact.stripFrontmatterFields(text, []), text);
});

test("an unclosed frontmatter block is left alone", () => {
  const text = "---\nsentiment: 3\nbody never closes\n";
  assert.equal(redact.stripFrontmatterFields(text, ["sentiment"]), text);
});

test("a key is matched after stripping Unicode whitespace, as str.strip does", () => {
  const text = "---\n\u00a0sentiment\u3000: 3\nkeep: 1\n---\nb\n";
  assert.equal(redact.stripFrontmatterFields(text, ["sentiment"]), "---\nkeep: 1\n---\nb\n");
});

test("the fence is matched after stripping whitespace on the first line", () => {
  const text = "---  \nsentiment: 3\n---\nb\n";
  assert.equal(redact.stripFrontmatterFields(text, ["sentiment"]), "---  \n---\nb\n");
});

test("a line with no colon is kept", () => {
  const text = "---\nsentiment\nkeep: 1\n---\n";
  assert.equal(redact.stripFrontmatterFields(text, ["sentiment"]), text);
});

test("removes a named section and keeps its neighbors", () => {
  const text =
    "## Recent Activity\nkept above\n\n## Client Satisfaction\nGrade: 4\nsecret client quote\n\n## Next Actions\nkept below\n";
  const out = redact.stripSections(text, ["Client Satisfaction"]);
  assert.ok(out.includes("## Recent Activity") && out.includes("kept above"));
  assert.ok(out.includes("## Next Actions") && out.includes("kept below"));
  assert.ok(!out.includes("Client Satisfaction"));
  assert.ok(!out.includes("secret client quote"));
});

test("consumes H3 subsections within the target", () => {
  const text = "## Team Health\nsentiment note\n### Sub detail\nmore secret\n## Delegation\nkept\n";
  const out = redact.stripSections(text, ["Team Health"]);
  assert.ok(!out.includes("Team Health") && !out.includes("Sub detail") && !out.includes("more secret"));
  assert.ok(out.includes("## Delegation") && out.includes("kept"));
});

test("a target section at EOF", () => {
  const out = redact.stripSections("## Intro\nhi\n## Team Health\nsecret to end\n", ["Team Health"]);
  assert.ok(out.includes("## Intro"));
  assert.ok(!out.includes("secret to end"));
});

test("an H1 ends the section", () => {
  const out = redact.stripSections("## Team Health\nsecret\n# New Chapter\nkept\n", ["Team Health"]);
  assert.equal(out, "# New Chapter\nkept\n");
});

test("an unlisted section is untouched", () => {
  const out = redact.stripSections("## Personal Brand\nkeep this\n", ["Personal"]);
  assert.ok(out.includes("## Personal Brand") && out.includes("keep this"));
});

test("removes all prefix variants", () => {
  const text =
    "## Recap\nkept\n## Team Health & Morale\nsecret A\n## Notes\nmid\n## Team Health and Morale\nsecret B\n## End\ntail\n";
  const out = redact.stripSectionPrefixes(text, ["Team Health"]);
  assert.ok(out.includes("## Recap") && out.includes("## Notes") && out.includes("## End"));
  assert.ok(!out.includes("secret A") && !out.includes("secret B") && !out.includes("Team Health"));
});

test("a prefix does not strip an unrelated section", () => {
  const out = redact.stripSectionPrefixes("## Team Standup\nkeep me\n", ["Team Health"]);
  assert.ok(out.includes("## Team Standup") && out.includes("keep me"));
});

test("empty prefixes is a no-op", () => {
  const text = "## Team Health\nx\n";
  assert.equal(redact.stripSectionPrefixes(text, []), text);
});

test("strips Augusto Context and C-Level Relationship", () => {
  const text =
    "## Recent Activity\nkept\n## Augusto Context\nRiley is at 6% utilization, -$1,234, eighth consecutive flag\n" +
    "## C-Level Relationship\nDepth 62 / Breadth 40, cell 616-555-0100, kids in college\n## Next Actions\nkept\n";
  const out = redact.stripSectionPrefixes(text, ["Augusto Context", "C-Level Relationship"]);
  assert.ok(out.includes("## Recent Activity") && out.includes("## Next Actions"));
  for (const gone of ["Augusto Context", "utilization", "C-Level Relationship", "616-555-0100"]) {
    assert.ok(!out.includes(gone), gone);
  }
});
