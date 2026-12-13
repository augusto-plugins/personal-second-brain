---
name: brain-track-actions
description: >
  Maintain the owner's single ranked to-do list: a standalone check-off-able
  note with Today, This Week, and On the Radar tiers plus a Waiting On list of
  things owed by others. Use when the user says "update my action list",
  "what's on my plate", "refresh my to-dos", or after brain-routine-morning runs. A
  curator, not a tracker: it gathers candidates from daily notes and open
  threads, ranks by urgency, reconciles what the owner checked off, and never
  checks a box for them. Does not handle: the aging ledger of every open loop
  (use brain-track-threads), the morning note itself (use brain-routine-morning), or filing
  inbox items (use brain-capture-inbox).
---

# Action List

## 1. Purpose

Most owners run their day off a scatter of half-remembered promises: a line
in yesterday's daily note, a thread someone else is waiting on, a thing they
told themselves they'd get to this week. None of that is one list, so none of
it gets worked reliably. This skill is that one list: a single note the owner
can open and actually work from, everything they personally owe ranked by
urgency across every project and area at once, not scattered across whichever
note happened to capture it first. It is a curator sitting on top of what the
brain already knows, not a new place to track things from scratch.

The primary user is a business user in Claude Desktop or Cowork. Nothing in
this skill requires them to hear the words git, shell, repository, PARA,
YAML, or frontmatter; they just say "update my action list" and get a note
back.

## 2. Process

1. **Establish the brain map first**, the same opening move every operator
   skill makes: call `brain-core-map` and work from its named fields rather than
   guessing at or hardcoding a path. This skill needs `areas_root` (where the
   "Action List" note itself lives, and where it looks for an "Open Threads"
   note if one exists), `daily_notes` (to gather the last 7 days of
   candidates), and `operator_config` (for `quiet_zones`). If the map reports
   the vault isn't builder-shaped, no recognizable structure and no
   `brain.yml`, stop there and route the owner to `brain-setup-convert` or
   `brain-setup-new` as `brain-core-map` itself would; do not press on or invent a
   structure. From this point forward, this skill never reads, lists, or
   summarizes anything under a path named in `quiet_zones`, at any step
   below, including if a quiet zone sits inside a project or area this list
   would otherwise pull from.

2. **Find or create the "Action List" note directly under `areas_root`.**
   This is a single standalone note, not a folder of entries; if it already
   exists, work from it in place, and if it doesn't, create it fresh with
   the four section headings from step 3 below, empty, plus an empty
   `## Recently Done` section beneath them, plus the standard frontmatter
   for a written output (`type`, `created`, `tags`, `related`) per the
   vault's own conventions. Never create a second copy of this note.

3. **Reconcile first, before gathering anything new.** Read the note as it
   currently stands and find every item the owner has checked off, in any
   of the four sections, since the last run; reconciliation applies
   uniformly across `## Today`, `## This Week`, `## On the Radar`, and
   `## Waiting On` alike, since a checked `## Waiting On` item (the other
   party delivered) is exactly as closed as a checked to-do. Move each
   checked item out of its section and into `## Recently Done` at the
   bottom of the note, recorded as a single dated line: what it was and the
   date it was checked. This happens before any new candidates are pulled
   in, so a stale, already-finished item never survives into a fresh pass
   by accident. `## Recently Done` is the closure-evidence record: it is
   what the sibling skill that maintains the aging ledger of every open
   loop reads to confirm a thread closed. This skill never opens or edits
   that ledger itself; it only keeps `## Recently Done` current and
   mentions what was just completed in the run's own summary. On this same
   pass, prune any `## Recently Done` entry older than 14 days; those
   entries have done their job as closure evidence and don't need to
   linger. 14 days is chosen to outlast a normal refresh cadence of the
   threads ledger that reads this section, so a closure record stays
   available long enough for the sibling skill to actually see it.

4. **Gather candidates**, skipping silently over anything under a quiet
   zone:
   - the `## Follow-ups` and any un-actioned `## Top 3` leftovers from the
     last 7 daily notes under `daily_notes`;
   - if a note named "Open Threads" exists directly under `areas_root` (the
     aging-follow-up ledger a sibling skill maintains), the entries in its
     `## Active Threads` and `## Escalation` sections, never `## Lapsed` or
     `## Done`; if no such note exists yet, skip this source entirely and
     say nothing about its absence.

5. **Rank every candidate into a tier** using the exact semantics in section
   3 below, folding in whatever survived reconciliation from the previous
   pass rather than starting the tiers over from nothing.

6. **Rewrite the note in place** with exactly these four working sections,
   by exact name and in this order: `## Today`, `## This Week`,
   `## On the Radar`, `## Waiting On`, with `## Recently Done` sitting below
   them as a fifth, closing section. Every item in all four working
   sections, `## Waiting On` included, is a checkbox line (`- [ ] ...`), so
   the owner can mark any of them done directly in the note. Each item
   links back to its source with a wikilink, whether that's the daily note,
   meeting note, or Open Threads entry it came from, the same wikilink
   convention every other note output in the vault follows.

## 3. Tier semantics

- **`## Today`**: max 5 items. If more than 5 candidates qualify, only the 5
  most urgent make the cut; the rest fall to This Week instead.
- **`## This Week`**: max 10 items, same rule, overflow falls to On the
  Radar.
- **`## On the Radar`**: unlimited. Anything sitting here untouched for 30 or
  more days is not silently dropped; it is proposed as a drop in the run's
  summary, and only removed once the owner confirms. Left unconfirmed, it
  stays exactly where it is.
- **`## Waiting On`**: not the owner's own to-dos. This tier is things owed
  BY others TO the owner: a deliverable, an answer, a decision someone else
  owes them. Every entry names who owes it and since when, so the owner can
  see at a glance who to nudge and how long it's been sitting. It is still
  a checkbox item like the other three tiers; the owner checks it off once
  the other party actually delivers, and reconcile picks that up on the
  next run exactly like any other closed item.
- **`## Recently Done`**: not a ranked tier, a closing log. Every item
  reconciled off any of the four sections above lands here as a single
  dated line (what it was, the date it was checked), oldest first or
  newest first, either is fine as long as it's consistent. Entries older
  than 14 days are pruned on a later run. This section is the persistent
  closure-evidence record the aging-ledger sibling skill reads.

## 4. The cardinal rule

The skill never checks a box; only the owner marks something done.

## 5. Usage log

When the run ends, whether or not anything was written, append one line to
`Dashboards/Usage.md`, found through the map's `dashboards` field:
`- YYYY-MM-DD HH:MM · brain-track-actions`, in 24-hour local time. If the file is missing,
create it from the `usage-log.md` reference in brain-setup-routines with
`Class: none`. Append only. Record nothing but the date, the time and this
skill's name.

## 6. Portal progress signal

When the run ends, if the portal's `personal-second-brain__record_signal` tool
is available in this session, call it once as the `portal-signal.md` reference
in brain-setup-routines describes, with `signal` set to `brain-track-actions`.
Otherwise nothing happens: say nothing about it and carry on.
