# brain-connect-manifest.json, schema version 1

Written by `brain-share-publish`'s publish engine when a share config sets
`manifest: true`. Read by `brain-share-receive` on the recipient side. The
private `.shared-brain-manifest.json` in the same folder is unrelated
sync bookkeeping with no stability promise; never read it.

## Shape

```json
{
  "schema_version": 1,
  "brain": "Sam's Brain",
  "config": "team.yml",
  "recipient": "team",
  "published_at": "2026-07-29T08:00:00-04:00",
  "files": [
    {
      "path": "Docs/Playbook.md",
      "bundles": ["playbooks"],
      "redacted": true,
      "sha256": "<hex sha256 of the published file's bytes>"
    }
  ],
  "redaction_summary": {
    "frontmatter_fields_stripped": ["sentiment"],
    "sections_stripped": ["Team Health"]
  }
}
```

## Field notes

- `brain`, `config`, `recipient` may each be null; readers must tolerate
  that. `recipient` is the share's recipient or topic name as the sender's
  config declares it.
- `bundles` is always a list: one file can be reached by more than one
  bundle. An empty list means the share is a flat config with no bundles.
- `sha256` is computed over the published (redacted) bytes, exactly what
  the recipient holds. Comparing it against a local hash of the same file
  detects modification; comparing it across publishes detects change.
- `redacted` is true when publishing changed the file's content (something
  was stripped), false when it is byte-identical to the source.
- `published_at` is one publish-level timestamp; there are deliberately no
  per-file timestamps (hashes, not clocks, answer "did this change").
- `redaction_summary` is aggregate for the whole share, not per-file.
  Self-redaction specifics are deliberately not itemized here.

## Compatibility policy

Additive-only within a schema_version: new fields may appear at any level
and readers must ignore fields they do not know. A field never changes
meaning or disappears without a `schema_version` bump. A reader that
encounters an unknown `schema_version` falls back to folder-only mode
(treat the share as manifest-less); it never fails the recipient over it.
