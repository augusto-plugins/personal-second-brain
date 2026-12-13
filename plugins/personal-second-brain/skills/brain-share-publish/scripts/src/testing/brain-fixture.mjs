// One complete, publishable brain for adapter tests.
//
// profile.resolve routes every config through _library.yml and brain_walls.py
// (no passthrough), so adapter tests need the full artifact set, not a flat
// config. The library declares all three arms-length default packs so tier
// defaults compose regardless of whether the config names packs explicitly.

import fs from "node:fs";
import path from "node:path";

export const LIBRARY = `bundles:
  docs:
    include:
      - "Docs/**/*.md"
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
`;

export const BRAIN_WALLS =
  'PATH_WALLS = ["Private/"]\n' +
  'CONTENT_PATTERNS = ["\\\\[secret\\\\]"]\n' +
  "HOUSEHOLD_PATH_WALLS = []\n" +
  "HOUSEHOLD_CONTENT_PATTERNS = []\n";

export const BRAIN_YML = `brain: "Test Brain"
root: "."
configs: ".claude/shared-brain"
default_config: "sam.yml"
`;

export const samYml = (out) => `recipient: sam
relationship: arms-length
bundles: [docs]
packs: [strip-morale, strip-client-satisfaction, strip-augusto-context]
self_redact: "Docs/Sam.md"
output_dir: "${out}"
`;

export const NOTE_A = "---\nsentiment: 4\n---\n# A\n\nbody\n";
export const NOTE_SAM = "---\nsentiment: 2\n---\n# Sam\n\nabout sam\n";

export function makeBrain(tmp) {
  const vault = path.join(tmp, "vault");
  const out = path.join(tmp, "out");
  const configs = path.join(vault, ".claude", "shared-brain");
  fs.mkdirSync(configs, { recursive: true });
  fs.mkdirSync(out, { recursive: true });
  fs.mkdirSync(path.join(vault, "Docs"), { recursive: true });
  fs.writeFileSync(path.join(vault, "Docs", "A.md"), NOTE_A);
  fs.writeFileSync(path.join(vault, "Docs", "Sam.md"), NOTE_SAM);
  fs.writeFileSync(path.join(vault, ".claude", "brain.yml"), BRAIN_YML);
  fs.writeFileSync(path.join(configs, "_library.yml"), LIBRARY);
  fs.writeFileSync(path.join(configs, "brain_walls.py"), BRAIN_WALLS);
  fs.writeFileSync(path.join(configs, "sam.yml"), samYml(out.split(path.sep).join("/")));
  return {
    brain_yml: path.join(vault, ".claude", "brain.yml"),
    vault,
    configs,
    out,
  };
}

/** Point CLAUDE_PLUGIN_DATA at a fresh folder for the duration of a test. */
export function useDataDir(t, base) {
  const prev = process.env.CLAUDE_PLUGIN_DATA;
  process.env.CLAUDE_PLUGIN_DATA = path.join(base, "data");
  t.after(() => {
    if (prev === undefined) delete process.env.CLAUDE_PLUGIN_DATA;
    else process.env.CLAUDE_PLUGIN_DATA = prev;
  });
}
