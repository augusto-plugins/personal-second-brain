# The conversion plan, and the label-block rules

## The plan's shape

One section per CURRENT folder (loose root files are their own section),
so the owner reads it against the structure they already know:

```
## Clients/ (14 notes)

| Note | Proposed home | Why |
|---|---|---|
| Harborline.md | 30 - Resources/Companies/Harborline.md | it describes the company itself; one canonical note per entity |
| 2026-03-04 Harborline kickoff.md | 20 - Projects/Harborline Rollout/Meetings/ | dated meeting for an active project |
```

After the per-folder sections, four short closing blocks:

1. **New structure**: the six numbered folders (plus `Daily Notes/` if
   chosen), one line each on what they hold.
2. **The label block**: one sentence telling the owner every note gets a
   small label block at the top so tools can tell what kind of note it
   is, and that nothing already written in a note changes.
3. **Folders removed at the end**: only those left empty by the moves,
   listed by name.
4. **The restore point**: its exact location.

Non-markdown files (images, PDFs) get their own rows whenever their
folder's notes disperse: each is listed with its destination (default:
alongside the note that references it when that is identifiable, else a
`30 - Resources/Attachments/<source folder>/` home), so the owner
confirms where every file goes, not just notes.

Confirmation is of the whole plan. Amendments rewrite the affected rows
and the plan is confirmed again in full.

## Where a note goes (guidance, not a straitjacket)

- A folder the owner named as an Area becomes `10 - Areas/<Area>/`, and
  its notes move inside it together, keeping any subfolders they already
  sit in. Every area is a folder, however few notes it starts with, so
  it has room to grow. The plan designates one existing note in that
  folder as the Area's hub, keeping its own filename (never renamed);
  when no note in the folder plays that role, a new hub named
  `<Area>.md` is created inside the folder (creating is not renaming).
  An Area the owner named with no folder behind it gets the same: a new
  `10 - Areas/<Area>/` holding a new `<Area>.md` hub. The entity rule
  below still wins: a note about a person or a company files to its
  canonical Resources home even when it came from an Area's folder, and
  the Area links to it.
- Work with an end date the owner confirmed becomes
  `20 - Projects/<Project>/` with its notes inside. The plan designates one
  existing note as the project's root (keeping its own name), or creates a
  new `<Project>.md` when none plays that role, same as an Area's hub.
- Notes about a person or a company file to `30 - Resources/People/` or
  `30 - Resources/Companies/`, one canonical note per entity.
- Reference material by topic goes to `30 - Resources/<Topic>/`.
- Plainly finished or abandoned work goes to `40 - Archive/`.
- Anything that fits nowhere confidently goes to `00 - Inbox`. Never
  invent a category to avoid the inbox; the inbox is the honest answer.

## Name collisions

Two notes can propose the same destination path (two notes from
different folders both wanting `30 - Resources/Companies/Harbor
Steel.md`, say). Collisions are detected while the plan is built and
shown as their own rows, each carrying the options from the Hard rules:
keep both in their distinct source-named subfolders under the
destination, send one to `00 - Inbox`, or hold one in place. The entity
rule above ("one canonical note per entity") never means merging or
replacing at conversion time: two notes about the same entity both
survive the conversion, the second landing wherever the owner picked
from the collision options, and merging them into one canonical note is
the owner's own editorial work later, not something this skill does for
them.

## Date-named notes

A note named like `YYYY-MM-DD.md` (or with an obvious date prefix and no
other subject) is a daily or journal note. If the owner said yes to the
daily-note habit, these file to `Daily Notes/`. That rule wins even when
the dated notes came from a folder the owner named as an Area; the Area
keeps its hub note and links onward, and the plan says which notes
moved. If they said no, they stay with their content grouping (a
`Journal/` folder the owner wants to keep becomes reference material,
not a deletion candidate), and the plan says so explicitly. A dated note
WITH a subject ("2026-03-04 Harborline kickoff") is a meeting note, not a
daily note.

## The label block (frontmatter) inference rules

Every filed note gets the five-field block, adding only what is missing
and never changing an existing value:

- `type`: keyed to the ROLE the plan assigned a note, not its filename.
  The note the plan designates as an Area's hub gets `type: area`
  whatever its own name is; the note the plan designates as a Project's
  root gets `type: project` whatever its own name is. The rest stay
  destination-based: notes in a `Meetings/` folder or dated-with-subject
  names are `meeting`; `Daily Notes/` are `daily`; `30 - Resources/People/`
  are `person`; `30 - Resources/Companies/` are `company`; everything
  else is `note`. This is what lets tools find a project's root by its
  `type`, not its name.
- `created`: the note's own evidence, in order: an existing `created`
  field (kept as-is), a date in the filename, else the file's
  modification date.
- `status: active` unless the note filed to `40 - Archive/` (then
  `archived`). Like every inferred field, this is a default for notes
  with no `status` of their own; an existing value always stays.
- `tags: []` and `related: []` when absent.

A note that already has a full or partial block keeps every field it
has, exactly as written, even where the inference rules would have
chosen differently. The owner's existing metadata outranks inference.
When a note's existing top block is malformed or ambiguous (not clean
YAML between `---` fences), the note is moved WITHOUT any frontmatter
edit and flagged in the plan; never risk corrupting what is there.
