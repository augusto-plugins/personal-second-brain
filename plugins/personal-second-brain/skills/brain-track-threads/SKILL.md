---
name: brain-track-threads
description: >
  Maintain the aging ledger of every open loop in the brain: promises made,
  follow-ups owed, and decisions pending, each with its source and age. Use
  when the user says "update my open threads", "what's still open", "what am
  I forgetting", or before any planning session. Extracts threads from recent
  daily notes and meeting notes, ages everything, escalates at 14 days, and
  lapses untouched threads at 21 days into an archive section, never
  deleting. Does not handle: the ranked do-this-next list (use brain-track-actions),
  creating the daily note (use brain-routine-morning), or filing meetings (use
  brain-capture-meeting).
---

# Thread Tracker

## 1. Purpose

Every open commitment that isn't written down somewhere with an age on it
eventually gets forgotten, not because anyone stopped caring, but because
nothing was tracking how long it had been sitting. This skill is the aging
ledger underneath the action list: while `brain-track-actions` ranks what the owner
should work on next, `brain-track-threads` is the wider net that nothing promised,
followed up on, or decided-but-not-yet-acted-on quietly falls out of. It
extracts threads from the brain's own recent activity, watches how old each
one gets, and surfaces the ones that have gone quiet for long enough to need
a nudge, without ever throwing one away.

The primary user is a business user in Claude Desktop or Cowork. Nothing in
this skill requires them to hear the words git, shell, repository, PARA,
YAML, or frontmatter; they just say "update my open threads" and get a note
back.

## 2. Process

1. **Establish the brain map first**, the same opening move every operator
   skill makes: call `brain-core-map` and work from its named fields rather than
   guessing at or hardcoding a path. This skill needs `areas_root` (where the
   "Open Threads" note itself lives, and where it looks for an "Action List"
   note if one exists), `daily_notes` (to gather the last 7 days of
   candidates), `projects_root` (to check meeting notes for action items),
   and `operator_config` (for `quiet_zones`). If the map reports the vault
   isn't builder-shaped, no recognizable structure and no `brain.yml`, stop
   there and route the owner to `brain-setup-convert` or `brain-setup-new` as
   `brain-core-map` itself would; do not press on or invent a structure. From this
   point forward, this skill never reads, lists, or summarizes anything
   under a path named in `quiet_zones`, at any step below, including if a
   quiet zone sits inside a project or area this skill would otherwise pull
   threads from.

2. **Find or create the "Open Threads" note directly under `areas_root`.**
   This is a single standalone note, not a folder of entries; if it already
   exists, work from it in place, and if it doesn't, create it fresh with
   the four section headings from section 3 below, in order and empty,
   plus the standard frontmatter for a written output (`type`, `created`,
   `tags`, `related`) per the vault's own conventions. Never create a second
   copy of this note.

3. **Close first, before extracting anything new.** Every thread currently
   sitting in `## Active Threads`, `## Escalation`, or `## Lapsed` gets
   checked against closure evidence before this run adds or ages anything.
   Closure evidence is any of:
   - an entry in the "Action List" note's `## Recently Done` section, under
     `areas_root`, that names the same promise (this is the closure record
     the `brain-track-actions` skill maintains for exactly this purpose);
   - a checkbox item still checked in any of the "Action List" note's
     working sections, if `brain-track-actions` hasn't reconciled it away yet, since
     a checked box is proof the thing happened whether or not it has been
     swept into `## Recently Done`;
   - a line in one of the last 7 daily notes under `daily_notes` that
     states, in the owner's or another party's own words, that the promise
     was kept;
   - a meeting note under `projects_root` whose action items mark the same
     commitment as resolved or addressed.

   This skill reads the "Action List" note for closure evidence but never
   writes or edits it; its own sibling skill, `brain-track-actions`, maintains that
   note.

   If a source is missing entirely (no "Action List" note exists yet, for
   example), skip that source silently and check the rest; tolerate absence
   without commentary. Every thread with closure evidence found this way
   moves out of whichever section it was in and into `## Done` as a single
   dated line: what the promise was, and the date it closed. This happens
   before any new candidates are gathered, so a thread that already closed
   never survives into a fresh pass by accident, and a lapsed thread that
   quietly got done in the meantime still gets its closure recorded rather
   than sitting in the archive forever.

4. **Extract new threads**, skipping silently over anything under a quiet
   zone:
   - promises, commitments, and pending decisions from the `## Follow-ups`
     and `## Decisions Made` sections of the last 7 daily notes under
     `daily_notes`;
   - open action items from meeting notes filed under `projects_root` in
     that same trailing week.

   Each candidate carries forward the owner of the promise (who owes it,
   not necessarily the vault's owner) and a wikilink back to the daily note
   or meeting note it came from.

5. **Dedupe against every thread still open** (in `## Active Threads`,
   `## Escalation`, or `## Lapsed`; closed threads in `## Done` are not
   compared against, since closed is closed). A new candidate that restates
   the same promise, reworded, from the same or a related source, is not a
   new thread: fold it into the existing one instead of creating a
   duplicate. Treat a genuine restatement or reaffirmation as substantive
   movement (see section 3 below) rather than silently resetting the clock
   on a thread nobody has actually touched.

6. **Age and re-sort.** Compute each surviving open thread's age in days
   from its most recent substantive evidence, either the date it was first
   captured or the date of its last reaffirmation from step 5, and rebucket
   every thread into the correct section using the exact thresholds in
   section 3. Rewrite `## Active Threads`, `## Escalation`, and
   `## Lapsed` in place; append any newly closed threads from step 3 to the
   bottom of `## Done`, oldest or newest first, whichever the note is
   already using, kept consistent run over run.

## 3. Aging rules

- **0-13 days old: `## Active Threads`.** A table with one row per open
  thread: the thread itself, the owner of the promise, a wikilink to its
  source, and its age in days. This is the live, day-to-day view; both
  `brain-routine-morning` and `brain-track-actions` read this section by exact name.
- **14+ days old: `## Escalation`.** Once a thread crosses 14 days with no
  substantive movement, it moves here (out of `## Active Threads`) carrying
  the same fields plus a one-line nudge naming who owes it and how long it
  has been waiting. `brain-routine-morning` and `brain-track-actions` also read this section
  by exact name, so a thread that has earned an escalation nudge is visible
  to both without either of them re-deriving age themselves.
- **21 days old with no substantive movement: `## Lapsed`.** A thread that
  reaches 21 days without a reaffirmation, a partial update, or any other
  sign of activity moves here, out of `## Escalation`, and is archived
  within the note itself, never deleted and never moved to a separate file.
  Each lapsed entry keeps its thread text, owner, source wikilink, and the
  age it had when it lapsed, plus the date it lapsed, so the record of what
  went quiet and when stays intact.
- **Revival.** A lapsed thread is not dead; it stays exactly where it is
  until either it closes (moves to `## Done` per section 2 step 3, the same
  as any other open thread) or the owner picks it back up. The owner
  revives one by acting on it or saying so; the next run then sees that
  activity as substantive movement, moves the thread back out of
  `## Lapsed`, and re-ages it from that point forward rather than from
  whenever it originally lapsed.
- **`## Done`.** Not an aged bucket, a closing log. Every thread closed in
  section 2 step 3 lands here as a single dated line: what it was and the
  date it closed. It sits at the bottom of the note, below `## Lapsed`.
  Unlike `## Lapsed`, nothing here is revivable, so entries are kept
  indefinitely as the note's historical closure record rather than pruned.

## 4. Evidence discipline

Every thread in every section carries a wikilink back to the daily note or
meeting note it came from; that link is what lets the owner, `brain-routine-morning`,
and `brain-track-actions` trace a promise back to where it was actually made rather
than trusting a bare description. A candidate thread that has no findable
source, for example something inferred secondhand from another thread
rather than tied to an actual note, is never silently kept as if it were
fully sourced. It is flagged plainly instead, with the source field marked
as unclear rather than a fabricated or borrowed wikilink, so the owner can
see at a glance which entries need a real citation and supply one rather
than trusting an unsupported line by accident.

## 5. Usage log

When the run ends, whether or not anything was written, append one line to
`Dashboards/Usage.md`, found through the map's `dashboards` field:
`- YYYY-MM-DD HH:MM · brain-track-threads`, in 24-hour local time. If the file is missing,
create it from the `usage-log.md` reference in brain-setup-routines with
`Class: none`. Append only. Record nothing but the date, the time and this
skill's name.

## 6. Portal progress signal

When the run ends, if the portal's `personal-second-brain__record_signal` tool
is available in this session, call it once as the `portal-signal.md` reference
in brain-setup-routines describes, with `signal` set to `brain-track-threads`.
Otherwise nothing happens: say nothing about it and carry on.
