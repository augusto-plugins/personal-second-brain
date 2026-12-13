---
name: brain-core-rules
description: >
  Apply the structural conventions of a well-formed second brain when creating,
  organizing, or auditing notes in a personal knowledge vault. Use when
  the user asks "where should this note go", "how should I structure my brain",
  "what folder does this belong in", "set up my vault structure", or wants a
  review of how a vault is organized. Produce concrete folder placement,
  frontmatter, and naming decisions. Applies to one person's markdown notes
  vault. An ambiguous request naming no collection (placing or reorganizing
  files) should first confirm this is a notes vault, since these conventions
  are wrong elsewhere. Does not handle: writing note content, placing files in
  a client engagement repo (engagement-conventions), standing up a brand-new
  vault (brain-setup-new), converting an existing non-conventions vault
  (brain-setup-convert), publishing a slice of a brain (brain-share-publish), receiving a
  shared slice (brain-share-receive), or querying Augusto's shared Second Brain
  (augusto-2nd-brain plugin).
---

# Brain Conventions

## Purpose

A second brain is only useful if its structure is predictable. These are the
conventions that make a vault navigable by a person and legible to an agent, and
they are the same conventions a shared slice of a brain relies on: a recipient can
only make sense of a projection if they know the shape it follows.

## When to use / when not to use

**Use this skill when:**
- Deciding where a new note belongs
- Setting up or reorganizing a vault's folder structure
- Auditing a vault for structural drift
- Authoring another skill that needs to reason about vault layout

**Do NOT use this skill when:**
- Standing up a brand-new vault from nothing. That is `brain-setup-new`.
- Writing the substance of a note. This skill covers where and how, not what.
- Publishing a redacted slice to someone. That is `brain-share-publish`.
- Ingesting a projection someone shares with you. That is `brain-share-receive`.
- Querying Augusto's shared Second Brain over MCP. That is the `augusto-2nd-brain`
  plugin, a different capability with a similar name.
- Converting an existing vault of notes into this structure. That is `brain-setup-convert`.

## Instructions

### 1. Top-level structure is PARA, numbered

Numbering forces sort order and makes the hierarchy obvious:

| Folder | Holds |
|---|---|
| `00 - Inbox` | Capture with no friction. Processed on a cadence, never a permanent home. |
| `10 - Areas` | Ongoing responsibilities with no end date. |
| `20 - Projects` | Work with a goal and a finish line. |
| `30 - Resources` | Reference material by topic. |
| `40 - Archive` | Completed and inactive. |
| `90 - Templates` | Reusable note structures. |

### 2. A project is a folder, not a file

Every project is a folder containing a root note plus everything related to it.
The root note's name describes the work, not the folder, so one client folder can
hold several engagements over time.

```
20 - Projects/
└── <Client>/
    ├── <Engagement>.md          # the root note, type: project
    ├── Meetings/                # one file per meeting, dated
    │   └── YYYY-MM-DD - <title>.md
    └── Updates/                 # dated capture notes
```

To find a project's root note, glob the folder and take the note whose frontmatter
is `type: project`. Do not assume the root note is named after its folder.

### 3. An area is a folder too

Every area is a folder from the day it is created: a hub note named for the
area plus everything that accumulates about it. An area has no end date, so it
keeps growing, and a single file has nowhere to put the meetings, plans and
records it collects over the years.

```
10 - Areas/
├── _index.md
└── <Area>/
    ├── <Area>.md                # the hub note, type: area
    ├── Meetings/                # one file per meeting, dated
    │   └── YYYY-MM-DD - <title>.md
    ├── Updates/                 # dated capture notes
    └── <Sub-area>/              # a sub-area, same shape
        └── <Sub-area>.md        # its own hub, type: area
```

The hub is named for the area so `[[<Area>]]` links land on it, and it plays
the role `_index.md` (convention 7) plays elsewhere: what the area covers and
links to what is inside. Create a subfolder when the first note needs it, never
ahead of time. Past a handful of notes, organize by kind rather than by date:
`Meetings/`, `Updates/`, `Strategy/`, `Dashboards/`. A large area can hold
sub-areas, each a folder with its own hub.

To find an area's hub, glob the folder and take the note whose frontmatter is
`type: area`, the same as a project's root note (convention 2). A vault
converted from older notes may have a hub with a different name.

Besides the area folders, `10 - Areas/` holds only its `_index.md` and, in a
vault that runs the operator routines, the operator's running
lists: `Action List.md`, `Open Threads.md` and the `Reviews/` folder. They cut
across every area, so they are not areas themselves.

A vault set up before this convention may hold an area as a single file,
`10 - Areas/<Area>.md`. When auditing, flag it with a one-move fix: put the
note inside a new folder of the same name, `10 - Areas/<Area>/<Area>.md`. The
note keeps its name, so every link to it still resolves (convention 6).

### 4. One canonical note per entity

Each person, company, or other entity gets exactly one note, named for the entity
with abbreviations as `aliases:` in frontmatter. That note owns the bare
`[[Entity]]` link. Time-bound work about the entity lives elsewhere and links back.

### 5. Frontmatter carries the machine-readable facts

```yaml
---
type: note | project | area | resource | meeting | daily | person | company
tags: []
created: YYYY-MM-DD
status: active | complete | archived
related: ["[[linked note]]"]
---
```

`type` is the discriminator every agent keys on. Anything an agent should reason
about (a role, a status, a grade) belongs in a field, not only in prose: prose gets
scraped unreliably, and a missing field silently drops the note from whatever
process depends on it.

### 6. Move notes, never rename them

Wikilinks resolve by basename regardless of folder depth, so relocating a note
never breaks a link and renaming one breaks every link to it. When reorganizing,
move freely and rename only deliberately.

### 7. Index notes per folder

Any folder that accumulates notes gets an `_index.md` listing its contents. This is
what makes a folder browsable without a file tree, and it is what a recipient of a
shared slice reads first.

### 8. Folders for structure, tags for cross-cutting attributes

The folder answers "what kind of thing is this." Tags answer "what does this touch"
across folders. Do not encode the same fact both ways.

### 9. A `Dashboards/` folder holds agent-refreshed snapshots

A vault that runs agent routines (this plugin's operator skills) keeps one
`Dashboards/` folder for live snapshot notes: views a routine rewrites on its
cadence and the owner reads, as opposed to notes a person authors. Conventional
placement is the vault root (where the operator's onboarding scaffolds it if
none exists) or by kind inside the vault's primary area (convention 3); a
vault gets at most one. Its index note is `Dashboards.md`, carrying the
standard frontmatter of convention 5 plus a plain-language line on what lives
there, and it plays the role `_index.md` (convention 7) plays elsewhere.
Because everything in it is a regenerable view, a dashboard is never the
canonical home of a fact: the facts live in ordinary notes, and the dashboard
summarizes and links to them. One file in it is appended to rather than
regenerated: `Usage.md`, the operator's run log, one line per routine run
holding only the date, the time and the skill's name. It is the one note any
operator skill may write to, the single exception to one skill owning one
note, and it holds no facts about the owner's work, only that a routine ran.

## Examples

**Example input:**
> I just had a kickoff call with a new client, Harborline. Where does the note go?

**Example output:**
Create the project folder and the meeting note inside it, plus the company's
canonical note if it does not exist:

- `20 - Projects/Harborline/Harborline <Engagement Name>.md` with `type: project`
- `20 - Projects/Harborline/Meetings/2026-07-24 - Kickoff.md` with `type: meeting`
- `30 - Resources/Companies/Harborline.md` with `type: company`, owning the bare
  `[[Harborline]]` link, linking down to the engagement

**Example input:**
> I sit on a nonprofit board that meets every month. Where do my board notes go?

**Example output:**
A board seat has no end date, so it is an area. Create its folder and hub, and
file each meeting inside it:

- `10 - Areas/Nonprofit Board/Nonprofit Board.md` with `type: area`
- `10 - Areas/Nonprofit Board/Meetings/2026-10-14 - October Board Meeting.md`
  with `type: meeting`, `related` linking back to `[[Nonprofit Board]]`
