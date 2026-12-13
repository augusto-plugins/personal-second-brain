// YAML reading that matches PyYAML's safe_load closely enough for the
// engine's own files (brain.yml, _library.yml, share configs): YAML 1.1
// scalars with PyYAML's boolean spellings, last duplicate key wins, one
// document only, and unknown tags are errors.

import YAML from "yaml";

export class YAMLError extends Error {}

const BOOL_TAG = "tag:yaml.org,2002:bool";
const PY_BOOL = /^(?:yes|Yes|YES|no|No|NO|true|True|TRUE|false|False|FALSE|on|On|ON|off|Off|OFF)$/;

const pyBool = {
  identify: (v) => typeof v === "boolean",
  default: true,
  tag: BOOL_TAG,
  test: PY_BOOL,
  resolve: (str) => /^(?:yes|Yes|YES|true|True|TRUE|on|On|ON)$/.test(str),
  stringify: ({ value }) => (value ? "true" : "false"),
};

export function safeLoad(text) {
  const doc = YAML.parseDocument(String(text), {
    version: "1.1",
    uniqueKeys: false,
    merge: true,
    prettyErrors: false,
    customTags: (tags) => tags.map((t) => (t.tag === BOOL_TAG ? pyBool : t)),
  });
  if (doc.errors.length) throw new YAMLError(doc.errors[0].message);
  const tagWarning = doc.warnings.find((w) => w.code === "TAG_RESOLVE_FAILED");
  if (tagWarning) throw new YAMLError(tagWarning.message);
  const out = doc.toJS({ maxAliasCount: 10000 });
  return out === undefined ? null : out;
}
