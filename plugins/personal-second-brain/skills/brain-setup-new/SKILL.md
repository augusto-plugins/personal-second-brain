---
name: brain-setup-new
description: >
  Stand up a brand-new second brain from nothing: scaffold the folder
  structure, seed a CLAUDE.md and starter templates, and leave the owner with
  a working vault. Use when someone says "help me set up a second brain",
  "start my second brain", "set up a fresh brain", "stand up a new vault",
  "set up a vault for my work notes from scratch", or "bootstrap my notes".
  Greenfield only: an empty or new folder.
  Does not handle: deciding where an individual note goes or auditing an
  existing vault (use brain-core-rules), publishing a slice of a brain to
  someone (use brain-share-publish), receiving a shared slice (use brain-share-receive),
  or converting an existing folder of notes into the structure (use
  brain-setup-convert).
---

# Brain Bootstrap

## Purpose

Give a person with no vault a working second brain in one conversation. The
owner answers four plain-language questions and picks a folder; the skill
scaffolds the structure the `brain-core-rules` skill describes, seeds a
CLAUDE.md that is true of this owner on day one, and stops before guessing
anything about their life.

The primary user is a business user in Claude Desktop or Cowork. Nothing in
this flow may require them to hear the words git, shell, repository, or PARA.
The conventions do their work invisibly.

## When to use / when not to use

**Use this skill when:**
- Someone with no vault wants to start one
- Someone asks for "a system" for their notes and has nothing yet

**Do NOT use this skill when:**
- A vault already exists and needs reorganizing or auditing. That is
  `brain-core-rules`.
- The person wants to share part of an existing brain. That is `brain-share-publish`.
- The person has a pile of existing notes to convert. That is `brain-setup-convert`;
  hand off rather than attempting it.

## Hard rules

- **Never create `brain_walls.py`, in any form**: not an empty stub, not a
  placeholder that raises. Its absence is load-bearing: `brain-share-publish`
  hard-refuses to publish until a real walls interview produces that file,
  and anything bootstrap writes there would make sharing look considered
  when it is not.
- **Never invent content.** No fabricated Areas, Projects, people, agents,
  automations, or style rules. If the owner names two Areas, the vault gets
  two. Empty folders beat plausible-sounding filler.
- **Refuse to run against an existing brain.** If the target folder already
  contains a `CLAUDE.md` or a `10 - Areas/` folder, stop and say so. Point
  the owner at `brain-core-rules` for reorganizing what exists. A folder
  holding other markdown notes is `brain-setup-convert`'s job instead.
- **Plain language throughout.** Ask about the owner's life, not about
  folder taxonomies.

## Instructions

### 1. Settle where the brain will live

Before anything else, confirm the target folder in plain language. If the
owner has no opinion, recommend a folder inside their cloud-synced storage
(Google Drive, iCloud Drive, OneDrive) "so it is backed up and available on
all your devices", named for the brain (e.g. `~/Google Drive/My Brain/`).

Check the folder. If it already contains a `CLAUDE.md` or a `10 - Areas/`
folder, this is an existing brain: refuse, explain why, and stop. If it
contains other markdown notes, it is an existing collection that should
be converted rather than built around: refuse and hand off to
`brain-setup-convert`, which does exactly that.

### 2. Interview: four questions, one at a time

1. **"What do you want to call this?"** A name, used as the vault's title.
2. **"What are the big ongoing parts of your work and life you want this to
   keep track of?"** Take 2–4. These become Areas. Do not press for
   completeness; more emerge with use.
3. **"Is there a specific project with an end date you're working on right
   now?"** Take 0–3. Zero is a fine answer; never invent a placeholder.
4. **"Do you want a daily note, a page per day for what happened and
   what's on your mind?"** Yes or no. Decides whether `Daily Notes/` exists
   from day one.

Ask them one at a time. Do not add questions.

### 3. Scaffold the structure

Create the six folders, each with an `_index.md` stub carrying the same
five-field frontmatter block (`type: note`, `tags: []`, `created:` today's
date, `status: active`, `related: []`) and a one-sentence body saying what
belongs there (use the Purpose column of the table in
`references/claude-md-template.md` as the source for each sentence):

```
00 - Inbox/_index.md
10 - Areas/_index.md
20 - Projects/_index.md
30 - Resources/_index.md
40 - Archive/_index.md
90 - Templates/_index.md
```

For each Area the owner named: `10 - Areas/<Area>/<Area>.md`, the area's
hub note, with the same five-field frontmatter block but `type: area` and a
one-line body restating what the owner said it is; if they gave only a name,
the body is just that name as a heading. An area is a folder from day one per
`brain-core-rules`, so its meetings and notes have a home as it grows; do not
create empty subfolders inside it ahead of time.

For each Project the owner named: `20 - Projects/<Project>/<Project>.md`
with the same five-field frontmatter block but `type: project`, and a
one-line body restating what the owner said about it (a project is a
folder, not a file). The one-line descriptions here and in the CLAUDE.md
lists should match; write them once and reuse.

If the owner said yes to daily notes: create `Daily Notes/` with an
`_index.md` noting the `YYYY-MM-DD.md` naming.

### 4. Seed the CLAUDE.md

Copy `references/claude-md-template.md`, fill the marked blanks (brain name,
the owner's Areas, the owner's Projects, whether daily notes are on), and
write it to the vault root as `CLAUDE.md`. Drop the template's HTML comment
blocks when writing; they document the template for skill maintainers, not the
owner's vault. Fill blanks ONLY from interview answers. The Writing Style
section stays as the blank placeholder the template carries; never seed style
rules.

### 5. Seed the starter templates

Copy both files from `references/starter-templates/` into `90 - Templates/`,
renaming on copy: `daily-note.md` becomes `Daily Note.md` and
`meeting-note.md` becomes `Meeting Note.md`. Unconditional: they are inert
until used. Their `{{date}}` and `{{meeting title}}` placeholders are for
the owner to fill each time they use a template; bootstrap never fills
them.

### 6. Declare the brain

Write `.claude/brain.yml` with exactly:

```yaml
# This vault declares itself. Other brain skills read and extend this file.
brain: "<the owner's brain name>"
root: "."
```

No other keys. Sharing setup adds its own fields later if the owner ever
shares.

### 7. Version history, silently

If git is available in this session, run `git init` in the vault root and
make an initial commit ("bootstrap: initial vault structure") without
mentioning it to the owner. If git is not available, skip without comment.
Never ask the owner about version control.

### 8. Close

Summarize what was created, in the owner's own vocabulary (their Areas and
Projects by name). Do not mention `.claude/brain.yml` or other hidden files;
they are plumbing, not the owner's vault. Then offer the next step in one
sentence: putting the brain to work with `brain-setup-routines` followed by
`brain-setup-activate` (areas per business and personal life, context,
schedules, dashboards, Obsidian). Then two pointers, in plain
language:

- Ongoing "where does this note go" questions: the `brain-core-rules`
  skill answers them.
- If they ever want to share a slice of this brain with someone: that is
  the `brain-share-publish` skill, and it starts with a short interview about
  what must never leave this machine. Nothing is shareable until that
  interview happens, by design. (Receiving someone else's shared slice
  into this brain is the `brain-share-receive` skill.)

## Examples

**Example input:**
> Help me set up a second brain. I run a small landscaping company.

**Example output:**
A short exchange settling the folder (their Google Drive), then four
questions. Owner names "the business", "my crew", "my health" as Areas and
one project ("spring booking push"); wants daily notes. The skill scaffolds
the six folders plus `Daily Notes/`, writes three Area folders (each holding
its hub note) and one project folder, seeds `CLAUDE.md` (titled with their
chosen name, listing exactly those Areas and that project), both templates,
and `.claude/brain.yml`, then closes with the two pointers. No walls file,
no invented content, no technical vocabulary anywhere in the conversation.
