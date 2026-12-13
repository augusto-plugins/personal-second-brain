---
name: brain-setup-convert
description: >
  Convert an existing vault of markdown notes to the second-brain
  conventions, in place, without losing anything: a safety snapshot, a
  survey, an interview, a move plan the owner confirms, then the
  restructure. Use when someone says "convert my existing brain",
  "restructure my vault", "adopt my personal notes into the conventions",
  "my own vault is a mess, organize it into the system", or when
  brain-setup-new refused because the folder has content. Works only on an
  individual's personal notes vault (Obsidian or a plain folder of .md).
  This skill moves files in bulk, so proceed only once the target is
  confirmed as one person's own notes; if unsure, ask before touching
  anything. Does not handle: shared or work-owned collections
  (engagement-adopt), starting from an empty folder (brain-setup-new),
  auditing an already-converted vault (brain-core-rules), publishing a
  slice (brain-share-publish), or ingesting a share from someone else
  (brain-share-receive).
---

# Brain Adopt

## Purpose

Someone has a real vault of notes in their own structure and wants it
converted to the conventions a well-formed brain follows. This skill does
that conversion in place: every note survives, every link keeps working,
and nothing moves until the owner has seen and confirmed the complete
plan. The owner is at least as likely to be a business user in Claude
Desktop as a developer in a terminal; the whole flow is plain language,
and the confirmation step is where their control lives.

## When to use / when not to use

**Use this skill when:**
- An existing folder of markdown notes should become a conventions-shaped
  vault
- `brain-setup-new` refused because the target already has content

**Do NOT use this skill when:**
- The folder is empty or new. That is `brain-setup-new`.
- The vault already has the numbered folders and a `CLAUDE.md`. It does
  not need adopting; `brain-core-rules` audits it.
- The notes live in another app (Notion, Apple Notes, Google Docs). That
  export-and-import job is future scope; say so plainly rather than
  attempting it.

## Hard rules

- **Confirm the target is one person's own notes before anything else.** This
  skill moves files in bulk, and the expensive mistake is running it against a
  shared work repository — a client engagement repo most of all, where the
  layout is outward-facing and a restructure lands in someone else's next
  `git pull`. Stop and ask when any of these are true, and do not proceed on a
  guess:
  - the request says "this project", or names a client or an account
  - the folder sits under a client's or an employer's name
  - there is a git remote other people push to
  - the tree holds a charter, a decision log, deliverables, or meeting records
  A client engagement repo is `engagement-adopt`'s territory:
  `engagement-conventions` audits the layout and produces the move plan, and
  `engagement-adopt` runs it. Say so and stop, rather than adapting this skill
  to a repo.
- **Never delete a note, in any circumstance.** The only deletions ever
  proposed are old folders left empty by the moves, listed in the plan.
- **Never rename a note.** Moves only: links resolve by note name, so a
  move never breaks a link and a rename breaks every link to the note.
- **Never move a note onto another note.** When two notes would land at
  the same destination path, the plan surfaces the collision and the
  owner decides at confirmation time: keep them in their distinct
  source-named subfolders under the destination, send one to
  `00 - Inbox`, or hold one in place. A move that would overwrite is
  never executed.
- **Nothing moves before the owner confirms the complete plan.** No
  partial execution; a half-converted vault is worse than an unconverted
  one.
- **The safety snapshot comes first, always.** No snapshot, no
  conversion. If the environment can produce neither a git commit nor a
  zip copy, stop and say so.
- **Never overwrite an existing frontmatter value.** Only missing fields
  are added.
- **Never create `brain_walls.py`, in any form.** Same rule as
  brain-setup-new, same reason: its absence is what keeps sharing safely
  refused until a real walls interview happens.
- **Plain language throughout.** Talk about the owner's notes and their
  work, never about taxonomies or metadata.

## Instructions

### 1. Confirm the target and refuse the wrong jobs

Confirm which folder holds the notes. If it is empty or has no markdown
files, this is a new brain: hand off to `brain-setup-new`. If it already
has the numbered folders and a `CLAUDE.md`, it is already converted: offer
a `brain-core-rules` audit instead. If it has the numbered folders but
NO `CLAUDE.md`, that looks like an interrupted conversion: stop, say so,
and offer to make a restore point before doing anything else, rather
than re-planning over a mixed state without the owner choosing that
explicitly. Otherwise proceed.

### 2. Make the restore point

Always create the dated zip copy of the whole vault, named
`<folder name> before conversion <date>.zip`, described to the owner as
"a restore point in case you ever want to undo all of this." Write it to
the first of these homes that works:

1. **Next to the vault**, in its parent folder. The preferred home, but
   only reachable when the session can write there. A Desktop session
   that was granted just the vault folder cannot; that is the normal
   case there, not an error, so fall through without remarking on it.
2. **Inside the vault, at its top level.** Tell the owner it lives
   there. A restore-point zip at the vault root is invisible to the
   rest of this skill: the survey ignores it, the plan never moves it,
   and building the zip excludes any existing
   `* before conversion *.zip` so restore points never nest.
3. **A working/scratch area, as a last resort.** Create and verify it
   there, hand the file to the owner, and ask them to save it somewhere
   durable of their own before anything else happens. Scratch areas get
   cleaned up, so a restore point is not real until the owner confirms
   they have saved it; the conversion waits for that confirmation.

Wherever it lands, this zip is the REQUIRED restore point: after
creating it, verify it by listing its entries and confirming the count
covers the vault's files, before anything else happens. If no verified
zip can be produced in any of the three homes, stop and say so. If git
is also available: initialize a repository in the vault (if none) and
commit everything as-is, silently, without mentioning git to the owner;
this is a bonus alongside the verified zip, never a substitute for it.

### 3. Survey the vault

Read the folder tree and note counts, which notes already carry a label
block (frontmatter) and which fields, dated filenames, and folders that
look like people, companies, clients, meetings, or journals. Non-markdown
files (images, PDFs) travel with their folders and are otherwise left
alone; a restore-point zip at the vault root is not vault content and
never appears in the survey or the plan. A symlinked file or folder is flagged in the plan for the owner to
decide and is never moved by default. The survey is evidence for the
next two steps, never shown as a raw dump.

### 4. Interview, informed by the survey

The same four questions brain-setup-new asks, each grounded in what the
survey found:

1. **"What do you want to call this?"**
2. **"What are the big ongoing parts of your work and life this should
   keep track of?"** Take 2-4; where an existing folder obviously IS one
   of them, say so ("your Clients folder looks like ongoing work you're
   responsible for; should it become an Area?").
3. **"Is there a specific project with an end date in here?"** Take 0-3.
4. **"Do you want a daily note going forward?"** This also decides where
   date-named notes get filed (see the plan format reference).

Ask one at a time. The owner's existing structure is evidence of how they
think, not a mistake to erase: where a folder maps cleanly onto an Area
or Project, keep its notes together.

### 5. Propose the complete plan; nothing moves yet

Build the conversion plan per `references/conversion-plan-format.md`:
every note grouped by its current folder, its proposed home, and a
one-line reason; the new folder skeleton; the label block that will be
added to each note; the old folders that would be left empty and removed;
and where the restore point lives. Notes that fit nowhere confidently go
to `00 - Inbox`, never into an invented category.

Present it in digestible sections for a large vault, then ask for
confirmation of the WHOLE plan. Amendments update the plan and it is
re-confirmed. Only an explicit yes on the complete plan starts execution.

### 6. Execute, in this order

If the vault lives in a cloud-synced folder (Google Drive, iCloud Drive,
OneDrive), ask the owner to pause syncing for the few minutes this
execution takes and resume it after, so the mass move does not race the
sync engine. Prefer writing the restore-point zip outside the synced
folder when the owner can point to somewhere else (their Desktop, say);
otherwise proceed with it wherever step 2 landed it.

1. Create the six numbered folders, each with an `_index.md` carrying the
   five-field label block (`type: note`) and a one-sentence body (source:
   the Purpose column of the table in
   `../brain-setup-new/references/claude-md-template.md`). When the owner
   said yes to the daily-note habit, also create `Daily Notes/` with the
   same frontmattered `_index.md` noting the `YYYY-MM-DD.md` naming
   (mirroring brain-setup-new).
2. Move notes per the confirmed plan. As each note lands, add the
   five-field label block per the inference rules in
   `references/conversion-plan-format.md`; keep every existing field and
   value untouched, add only what is missing.
3. Seed `CLAUDE.md` from `../brain-setup-new/references/claude-md-template.md`
   exactly as brain-setup-new does (fill the marked blanks from the
   interview only, drop the template's HTML comment blocks, leave the
   Writing Style placeholder blank). When filling the Projects list, link
   each project by its actual root note name (the never-renamed file
   that now sits in the project folder), not the short name from the
   interview, so every link resolves. Do the same for the Areas list:
   link each Area by its designated hub note's actual filename, not the
   short name from the interview, so every link resolves.
4. Write `.claude/brain.yml` with exactly two keys, `brain:` (the owner's
   name for it) and `root: "."`, unless one already exists.
5. Copy the two starter templates from
   `../brain-setup-new/references/starter-templates/` into
   `90 - Templates/` (renaming to `Daily Note.md` and `Meeting Note.md`)
   only if that folder holds nothing beyond the `_index.md` written in
   step 1.
6. Remove exactly the now-empty old folders the confirmed plan listed.
   "Empty" means no notes and no attachments; system droppings like
   `.DS_Store` may be removed with the folder, and that is the only file
   deletion ever allowed.
7. If git is present, commit the converted vault, silently.

### 7. Close

Report in the owner's vocabulary: their Areas and Projects by name, how
many notes were filed where, how many landed in the Inbox for later
sorting, and where the restore point lives, always naming the verified
zip (git, when it also ran, is never the thing named here). Do not mention
`.claude/brain.yml` or other hidden files. Then say plainly that the brain is
organized but not working for them yet, and offer the next step in one
sentence: "Want to put it to work now? I'll set up your routines, split
your businesses and personal life into their own areas, connect your tools
if you want, schedule the capture and reviews, and build a Home dashboard."
On a yes, run `brain-setup-routines` and then `brain-setup-activate`. Then
the pointers: ongoing
"where does this go" questions are `brain-core-rules`; sharing a slice
someday is `brain-share-publish` (and starts with an interview about what must
never leave this machine); ingesting a share someone sends them is
`brain-share-receive`.

## Examples

**Example input:**
> My notes are a mess. I have a folder with Clients, Meetings, a Journal,
> and a bunch of loose files. Can you organize it into the system?

**Example output:**
A verified restore-point zip (next to the vault, or at the vault root
when the session can only write inside it), a survey, four grounded interview
questions (Clients becomes an Area; one client engagement with an end
date becomes a Project), a complete move plan the owner reads and
confirms, then the conversion: notes moved never renamed, label blocks
added without touching existing ones, loose unclassifiable files to
`00 - Inbox`, a seeded `CLAUDE.md`, and a closing summary in the owner's
own words with the restore point named.

## Reference files

- `references/conversion-plan-format.md`: the plan's exact shape, the
  label-block inference rules (type from the note's assigned role,
  created from the note's own evidence), and the date-named-notes rule.
- `../brain-setup-new/references/claude-md-template.md` and
  `../brain-setup-new/references/starter-templates/`: the seeded
  CLAUDE.md and starter templates, shared with brain-setup-new on purpose
  so the two skills can never drift apart on what a new vault's CLAUDE.md
  says.
