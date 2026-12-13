---
name: brain-share-receive
description: >
  Ingest a shared brain projection into your own second brain: place the
  synced folder where it belongs, keep it cleanly separate from your own
  notes, and see what changed since you last looked. Use when someone says
  "I received a shared folder from someone's brain", "connect this share to
  my vault", "what's new in the folder X shares with me", or "set up the
  notes someone is sharing with me". Requires an existing vault.
  Does not handle: standing up a vault from nothing (use brain-setup-new),
  publishing your own brain to someone (use brain-share-publish), converting an
  existing vault (use brain-setup-convert), or deciding where your own notes go
  (use brain-core-rules).
---

# Brain Connect

## Purpose

Someone is sharing a live, redacted slice of their brain with this person:
a folder of notes that refreshes on the sender's schedule. This skill makes
that folder a well-behaved part of the recipient's own vault: it lives in
one known place, their own tools leave it alone, and "what's new since I
last looked" is one question away.

The recipient is at least as likely to be a business user in Claude Desktop
as a developer in a terminal. The whole flow is plain language and plain
file operations; the JSON files involved do their work invisibly.

## When to use / when not to use

**Use this skill when:**
- A shared projection folder needs a home in the recipient's vault
- The recipient wants to know what changed in a share since they last looked

**Do NOT use this skill when:**
- The person has no vault yet. That is `brain-setup-new`; run it first.
- The person wants to publish their own brain to someone. That is
  `brain-share-publish`.
- Converting an existing vault of notes into this structure. That is `brain-setup-convert`.

## Hard rules

- **Never edit, rename, or delete anything inside the shared folder.** It
  is the sender's, refreshed on their schedule; local edits are overwritten
  and additions cause confusion. Anything the recipient wants to say about
  a shared note goes in their own notes elsewhere, linked with a normal
  `[[wikilink]]`.
- **Never write back to the sender.** The whole system is one-directional.
- **Never trigger or request a publish.** Refreshing is the sender's
  scheduled job.
- **Unknown manifest version means folder-only mode.** If
  `brain-connect-manifest.json` declares a `schema_version` this skill does
  not know (anything other than 1), treat the share as if it had no
  manifest at all. Never fail the recipient's setup over it.

## Instructions

### 1. Place the folder

The share arrives as a synced folder (usually Google Drive). If it so far
exists only in Drive's web interface (under "Shared with me") and is not
yet on this computer, walk the owner through getting it syncing first;
the short recipe is in `references/recipient-setup.md` under "Getting a
Drive share onto this computer". Its home in the vault is
`30 - Resources/Shared/<Sender>/`, one folder per sender, named for the
person or brain sharing it.

Prefer relocating the synced folder so it lives at that path directly.
Where the sync tool must own the folder's location, create the
`30 - Resources/Shared/` folder and link or alias the synced folder into
it; when neither works, record the folder's real location in a
`30 - Resources/Shared/<Sender>.md` note that links to it, so the vault
still has one canonical pointer. Explain the choice in plain language.

### 2. Keep house tools out

If the recipient's vault has housekeeping automation (anything that
proposes merging, archiving, renaming, or editing notes), add one line to
its instructions: never touch anything under `30 - Resources/Shared/`.
Details and the exact wording live in
`references/recipient-setup.md`.

### 3. First look

Read the folder. If `brain-connect-manifest.json` is present at its root
with `schema_version: 1`, use it: report what the share contains (the
sender may also have generated an `_index.md`, which is the same list in
prose), when it was last published, and what kinds of content the sender
strips before publishing. If there is no manifest, or its version is
unknown, report from the folder tree instead; everything still works, the
answers are just less precise.

Then record the starting point: write
`.claude/state/brain-connect-<sender-slug>-cursor.json` in the recipient's
vault (sender-slug is the sender folder's name, lowercased, spaces to
hyphens) containing the manifest's `files` list (each entry's `path` and
`sha256`) and its `published_at`. Without a manifest, store the folder's
file list instead, with each file's size and modification time standing in
for hashes.

Every folder listing this skill makes, here and in step 4 alike, skips the
four housekeeping files the publishing engine writes to the share's root:
`README-READ-ONLY.md`, `.shared-brain-manifest.json`,
`brain-connect-manifest.json`, and `_index.md`. They are plumbing, not
shared notes, and counting them would produce meaningless additions and
removals.

Root level only, exactly. The engine reserves those four names at the top
of the share and nowhere else, so a note at a path like `Docs/_index.md`
is an ordinary shared note that must be listed like any other. Folders
carry index notes by convention, so this is the normal case and not an
edge one. Skipping it by name at any depth would hide real content from
the recipient, and it would also disagree with the manifest, which counts
that note like any other: the two comparison paths would then report
phantom additions and removals against each other.

The cursor is the recipient's own bookmark; the sender never sees it.

### 4. What's new since I last looked

On request ("what's new in what <Sender> shares with me"), compare the
current manifest against the cursor:

- **Added:** paths in the manifest but not the cursor.
- **Changed:** paths in both whose `sha256` differs.
- **Removed:** paths in the cursor but not the manifest.

Report the three lists in plain language, lead with what the recipient
most likely cares about (new and changed), and then update the cursor to
the current manifest.

If there is no cursor file at all, this is either the recipient's first
look or a cursor they deleted. There is nothing to compare against, so
report the share's whole contents as new, say plainly that this is a fresh
starting point rather than a burst of activity from the sender, and write
the cursor as step 3 does. Never treat a missing cursor as an error, and
never leave it unwritten.

Without a manifest, do the same comparison on the folder listing, with one
rule for `changed`: a differing file size means changed, and a differing
modification time on its own does not. Sync tools rewrite modification
times on files whose content never moved, so reading the timestamp as the
signal would report the entire share as changed after an ordinary re-sync,
which trains the recipient to ignore the answer. Say plainly that
changed-detection is approximate in this mode.

When the stored cursor was built from a manifest (it holds hashes) but the
current look has no usable manifest, report added and removed paths
normally from the file lists, and describe files present in both as not
verifiable rather than guessing at changed. Say plainly that precision
returns the next time a manifest is available.

Update that cursor carefully: add the paths that appeared, drop the paths
that went away, and keep every hash it already holds, recording no hash
for the newly seen paths. Do not overwrite it wholesale with folder-only
data. Those stored hashes are the only thing that can answer "did this
change" once the manifest comes back, and replacing them with sizes and
timestamps discards that for nothing.

The mirror case runs the other way: the stored cursor is folder-only (sizes
and modification times, from before the sender offered a manifest) but the
current look has a healthy manifest. Report added and removed normally from
the two lists, describe files present in both as not verifiable this once
(there is no old hash to compare the new one against), and rebuild the
cursor from the manifest so precision starts now rather than waiting for a
second run.

## Examples

**Example input:**
> Jordan set up a shared folder from their brain called "Jordan's Brain - Platform
> Notes". What do I do with it?

**Example output:**
The folder is placed (or linked) at
`30 - Resources/Shared/Jordan's Brain - Platform Notes/`, the recipient's
housekeeping instructions gain the one exclusion line, the first look
reports the share's contents and redaction summary from its manifest, and
a cursor file is written. Later, "what's new from Jordan?" produces added /
changed / removed lists and moves the cursor forward.

## Reference files

- [references/recipient-setup.md](references/recipient-setup.md): the folder convention, the read-only rule, keeping housekeeping agents out, and the cursor file
- [references/manifest-schema.md](references/manifest-schema.md): the manifest's fields, which may be null, and the additive-only compatibility policy
