---
name: brain-routine-weekly
description: >
  Run the weekly review: synthesize the week's daily notes, meetings,
  decisions, and open loops into one dated review note with headlines, wins,
  losses, decisions, capture gaps, and a setup for next week. Use when the
  user says "run my weekly review", "review my week", "wrap up the week", or
  on the owner's configured weekly cadence (Friday or Sunday). Grounded only
  in what the brain actually captured; gaps are named as gaps. Does not handle:
  the daily loops (brain-routine-morning, brain-routine-evening), the running to-do list (use
  brain-track-actions), the open-loop ledger (use brain-track-threads), or briefs on one
  topic (use brain-ask-topic).
---

# Weekly Review

## 1. Purpose

This is the week's operating synthesis: the one note that turns five or six
days of daily notes, meeting captures, and small decisions into a single
readable account of what actually happened, what it cost or earned, and what
still needs doing. It is also the artifact that proves the operator is
earning its keep. A daily brief and an evening wrap are useful on their own,
but a week of them sitting unread in separate files proves nothing; a weekly
review that names real wins, real losses, and real capture gaps is the
evidence that the brain is actually being run, not just fed.

The primary user is a business user in Claude Desktop or Cowork. Nothing in
this skill requires them to hear the words git, shell, repository, PARA,
YAML, or frontmatter; they just say "run my weekly review" and get a note
back.

## 2. Process

1. **Establish the brain map first**, the same opening move every operator
   skill makes: call `brain-core-map` and work from its named fields rather than
   guessing at or hardcoding a path. This skill needs `daily_notes` (to
   collect the week's notes), `projects_root` (to collect meeting notes
   filed this week), `areas_root` (to write the review itself and to read
   the "Open Threads" and "Action List" notes when they exist), and
   `operator_config` (for `quiet_zones` and `cadence.weekly_review`). If the
   map reports the vault isn't builder-shaped, no recognizable structure and
   no `brain.yml`, stop there and route the owner to `brain-setup-convert` or
   `brain-setup-new` as `brain-core-map` itself would; do not press on or invent a
   structure. From this point forward, this skill never reads, lists, or
   summarizes anything under a path named in `quiet_zones`, at any step
   below, including if a quiet zone sits inside a project or area this
   review would otherwise pull from.

2. **Set the collection window and the review's date.** The window is
   Monday-through-today: the current calendar week, from this week's Monday
   up to and including whatever day the review actually runs, never the
   whole week in advance and never a prior week unless the owner asks for
   one by name. The review note itself is always dated for the Friday of
   that same week, whether or not that Friday has happened yet: if today
   falls Monday through Friday, that is this week's Friday; if today falls
   on a weekend, it is the Friday just past. This keeps every week's review
   filed under one consistent date regardless of which day the owner
   actually asked for it.

3. **Find or create the `Reviews` subfolder directly under `areas_root`**,
   the first time this skill runs in a vault, and find or create this
   week's `Weekly Review - YYYY-MM-DD.md` note inside it, using the date
   from step 2. If a review for that same Friday already exists, whether
   from an earlier run this week or a re-run today, refresh it in place
   rather than creating a second copy; never produce two review notes dated
   for the same Friday. A newly created note gets the standard frontmatter
   for a written output (`type`, `created`, `tags`, `related`) per the
   builder's conventions, which the owner never needs to see.

4. **Gather the week's evidence**, skipping silently over anything under a
   quiet zone:
   - every daily note under `daily_notes` dated Monday-through-today this
     week, reading all of its sections by their exact names: `## Top 3`,
     `## Decisions Due`, `## Stale & Aging`, and `## Notes` from
     `brain-routine-morning`, and `## Decisions Made`, `## Follow-ups`,
     `## Quick Captures`, and `## Reflection` from `brain-routine-evening`, whichever
     of these a given day's note actually carries (`## Notes` is the
     owner's own writing, and often the best source for `## Wins` and
     `## Losses & Lessons`);
   - every meeting note filed under `projects_root` this week, for example
     by `brain-capture-meeting`, once that skill exists in the vault;
   - if a note named "Open Threads" exists directly under `areas_root` (the
     aging-follow-up ledger `brain-track-threads` maintains), its active and
     escalating items, for context on what was already open going into the
     week; if no such note exists yet, skip this source entirely and say
     nothing about its absence;
   - if a note named "Action List" exists directly under `areas_root` (the
     ranked to-do note `brain-track-actions` maintains), its current tiers and its
     `## Recently Done` closure log, for the same reason; tolerate its
     absence silently as well.

   This skill works from the vault's own daily notes and meeting notes
   alone; it does not need or check for any connector, and never nags about
   one being absent. It never invents a meeting the vault has no record of;
   it can only see the meeting notes actually filed under `projects_root`
   plus whatever a daily note itself says about a meeting happening.

5. **Write the six sections into the dated review note**, in the order and
   using the exact rules in section 3 below, built only from what step 4
   actually gathered. Never invent a win, a loss, a decision, or a reason
   that isn't traceable to something the week's notes actually recorded.

6. **Propose next week's carry-forwards, do not write them.** Once the
   review note is written, name 3-5 candidate priorities for next week (the
   same list drafted into `## Next Week Setup`) and ask the owner whether
   to carry them into the Action List. This skill never edits the "Action
   List" note itself; that note belongs to `brain-track-actions`; if the owner says
   yes, phrase the result as proposing those items for `brain-track-actions` to pick
   up on its own next run, not as this skill writing to that note directly.
   If the owner says nothing or declines, the priorities stay exactly where
   they are, inside this review note's `## Next Week Setup` section, and
   nothing is proposed anywhere else.

## 3. Section content rules

Exactly these six headings, in this order, and no others:

- `## Headlines`: at most 5 one-liners summarizing the week. Never more than
  5, even when the week was eventful enough to tempt a longer list; pick the
  5 that matter most and leave the rest for `## Wins` and `## Losses &
  Lessons` to carry the detail.
- `## Wins`: what went well this week. Every entry cites the source note it
  came from, a wikilink to the daily note, meeting note, or Action List entry
  that is the actual evidence, never a bare claim with nothing behind it.
- `## Losses & Lessons`: what didn't go well, and what it teaches. Every
  entry cites its source note the same way `## Wins` does; a loss without a
  citation is not fit to print here, it belongs back in the owner's own
  reflection instead.
- `## Decisions`: every `## Decisions Made` entry found across the week's
  daily notes, collected in one place with the context each one carried and
  a wikilink back to the day it was made on. This section is a rollup, not a
  rewrite; it does not summarize a decision down to less than what the
  original entry said.
- `## Capture Gaps`: named plainly, never softened or omitted to make the
  week look tidier than it was. Two kinds of gap: days in the
  Monday-through-today window with no daily note at all, and meetings that
  left no note behind (see step 4's evidence discipline above for how this
  skill knows about a meeting in the first place). This section is what
  feeds the owner's own conversation about their capture habits; it exists
  to be looked at, not smoothed over.
- `## Next Week Setup`: 3-5 proposed priorities for next week, each with a
  one-line reason drawn from this week's evidence, an open decision, a
  pattern in the losses, a focus-list item that kept slipping. Never fewer
  than 3 unless the week's evidence genuinely does not support a third, and
  never more than 5; this is a short setup for next week, not a full plan.

## 4. Cadence

This skill reads `cadence.weekly_review` from `operator_config`: `friday`,
`sunday`, or `on-demand`. That setting only records which day the owner
prefers their review to land on; it has no scheduler of its own and never
blocks a request. On-demand always works regardless of the configured
cadence, whether the owner asks for it on the configured day, a different
day, or mid-week; the review's own date always follows step 2's rule above,
not the day the owner happened to ask.

## 5. Usage log

When the run ends, whether or not anything was written, append one line to
`Dashboards/Usage.md`, found through the map's `dashboards` field:
`- YYYY-MM-DD HH:MM · brain-routine-weekly`, in 24-hour local time. If the file is missing,
create it from the `usage-log.md` reference in brain-setup-routines with
`Class: none`. Append only. Record nothing but the date, the time and this
skill's name.

## 6. Portal progress signal

When the run ends, if the portal's `personal-second-brain__record_signal` tool
is available in this session, call it once as the `portal-signal.md` reference
in brain-setup-routines describes, with `signal` set to `brain-routine-weekly`.
Otherwise nothing happens: say nothing about it and carry on.
