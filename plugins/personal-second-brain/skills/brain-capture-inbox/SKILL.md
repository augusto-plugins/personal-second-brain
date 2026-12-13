---
name: brain-capture-inbox
description: >
  Triage the capture inbox of one person's own markdown notes vault: read each
  item, propose a destination with reasoning, add frontmatter and links, and
  file it once the owner agrees.
  Use when the user says "process my inbox", "triage my inbox", "file these
  notes into my vault", or when the vault's inbox has accumulated items.
  Applies to an individual's own notes vault: where a request names no
  particular collection, establish that you are in a notes vault before filing
  anything, since these destinations are wrong anywhere else. Escalates by age: items
  older than 7 days are flagged, older than 14 days default to a proposed
  archive. Always proposes before moving; never deletes anything. On a
  scheduled run with nobody to confirm, drafts the plan to an Inbox Review
  note and moves nothing. Does not handle:
  deciding conventions from scratch (use brain-core-rules), capturing meeting
  content into the brain (use brain-capture-meeting), or restructuring folders
  (use brain-setup-convert).
---

# Inbox Processor

## 1. Purpose

The whole point of an inbox is that capture stays frictionless: the owner
drops a thought, a pasted note, or a half-formed idea in one place and moves
on, trusting that it gets sorted out later rather than agonizing over where
it belongs the moment they write it down. This skill is the "later." It
exists so that pile never has to be dealt with by hand, one note at a time,
in a way that feels like a chore worth avoiding. Processing the inbox should
be cheap: one short review, one batch decision, done. If clearing the inbox
ever starts to feel like work, this skill has failed at its one job.

## 2. Process

1. **Establish the brain map first.** Call `brain-core-map` and work from its
   named fields rather than guessing at or hardcoding a path. This skill
   needs `inbox` (what it processes), `projects_root`, `areas_root`,
   `resources_root`, and `archive_root` (the candidate destinations), plus
   `quiet_zones` from the operator config. If the map reports the vault
   isn't builder-shaped, no recognizable structure and no `brain.yml`, stop
   there and route the owner to `brain-setup-convert` or `brain-setup-new`, the same
   way `brain-core-map` itself would; never press on or invent a structure. From
   this point forward, never read, list, or summarize anything under a path
   named in `quiet_zones`, including if a quiet zone happens to sit inside
   one of the candidate destination folders; treat that path as invisible
   for the rest of the run.

2. **List every item currently in the inbox, oldest first**, with each
   item's age in days since it was captured. This ordering matters: the
   oldest items are the ones most at risk of aging out, so they lead the
   review and the owner sees what needs attention soonest before anything
   newer.

3. **For each item, work out a proposed destination**: a project folder
   under `projects_root`, an area's folder under `areas_root` (inside the
   subfolder that fits, such as `Meetings/` or `Updates/`, when one does), a
   resource under `resources_root`, or the archive under `archive_root`.
   Read enough of the item to judge what it's actually about, not just its
   title. For every proposal, work out:
   - a one-line reasoning for that destination (what in the item points
     there);
   - the frontmatter it will gain once filed (this is internal plumbing
     the owner never needs to see or manage themselves, but the note still
     needs it to fit the rest of the vault: a type, a created date, tags,
     and related links, per the vault's own conventions);
   - the wikilinks it should pick up to connect it to whatever existing
     project, area, or resource note it's landing next to.

   If the destination is an area that is still a single note sitting
   directly under `areas_root` (a `type: area` note from a vault set up
   before every area was a folder), the row also proposes moving that note
   into a new folder of the same name first, `<Area>/<Area>.md`. The note
   keeps its name, so every link to it still resolves, and the move is part
   of what the owner confirms with the batch, never a separate surprise.

4. **Present the whole batch as a single plan table** before touching
   anything: one row per inbox item, its age, its proposed destination, and
   the one-line reasoning. This is a batch confirmation, not a per-item
   interrogation. The owner reviews the whole table at once and gives one
   yes (with edits to individual rows if they want a different call on a
   specific item), rather than being asked to approve each item one at a
   time. Never file a single item on its own initiative outside this batch
   flow.

5. **On confirmation, file each item**: move it out of the inbox to its
   confirmed destination, with the frontmatter and wikilinks worked out in
   step 3 now written onto the note. A destination the owner corrected in
   review gets filed where they corrected it to, not where originally
   proposed. Nothing moves until the owner has confirmed the batch, or the
   specific row, they're approving.

## 3. Aging rules

Every item's proposed destination is shaped by exactly how long it's sat in
the inbox:

- **7 or more days**: flagged "aging" in the plan table, so the owner sees
  it's been sitting longer than a quick capture should.
- **14 or more days**: proposed destination defaults to the archive, on the
  reasoning that an item nobody has acted on in two weeks is more likely
  dead weight than a live thread. This is a default proposal, not a forced
  outcome; the owner can rescue any item in that row and redirect it to a
  project, area, or resource instead when reviewing the plan table.

These two numbers, 7 and 14, are the only thresholds this skill uses. Do not
soften or tighten them for any individual item.

## 4. Safety

Propose, then confirm, always. Nothing gets filed, moved, or archived until
the owner has approved the plan table (or their edited version of it) for
that run. Never file anything on a first pass with no review step.

Move, never delete. Filing an item out of the inbox always means relocating
the note to its destination folder, never removing it outright. The archive
destination is itself just another folder items move to, not a deletion.
Nothing this skill does ever permanently discards a note.

When an inbox item duplicates a note that's already filed elsewhere in the
vault, never silently drop the inbox copy and never silently keep it either.
Surface the diff: show what the inbox item says next to what the already-filed
note says, and propose keeping the filed note as the surviving copy (folding
in anything genuinely new from the inbox item first, if there is any). The
owner confirms that call as part of the same batch review, the same as any
other proposed destination.

## 5. Unattended runs

A scheduled run has nobody to confirm the batch. When the request says so
("nobody is here to confirm", "draft the filing plan"), or the session is a
scheduled run, do steps 1 to 4 and then, instead of asking, write the plan
table to `Inbox Review.md` in the map's `dashboards` folder, replacing the
previous draft, with the date and time it was drafted. Move nothing, edit no
inbox item, and file nothing. This is the only note an unattended run writes
besides the usage log.

The next attended run of this skill starts from `Inbox Review.md` when it
exists and is less than three days old: it re-checks each row against the
inbox (items may have been filed or added since), presents the refreshed
table, and asks for the one batch yes as usual. After filing, it replaces the
draft with a single line saying the plan was applied and when.

Inbox items marked `needs_home: true` (placed there by
`brain-capture-sources`) list their candidate homes in the note; use those as
the first candidates and name them in the reasoning.

## 6. Usage log

When the run ends, whether or not anything was written, append one line to
`Dashboards/Usage.md`, found through the map's `dashboards` field:
`- YYYY-MM-DD HH:MM · brain-capture-inbox`, in 24-hour local time. If the file is missing,
create it from the `usage-log.md` reference in brain-setup-routines with
`Class: none`. Append only. Record nothing but the date, the time and this
skill's name.

## 7. Portal progress signal

When the run ends, if the portal's `personal-second-brain__record_signal` tool
is available in this session, call it once as the `portal-signal.md` reference
in brain-setup-routines describes, with `signal` set to `brain-capture-inbox`.
Otherwise nothing happens: say nothing about it and carry on.
