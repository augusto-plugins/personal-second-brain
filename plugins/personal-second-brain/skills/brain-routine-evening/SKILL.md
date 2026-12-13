---
name: brain-routine-evening
description: >
  Close the day: draft today's decisions, follow-ups, quick captures, and a
  reflection prompt into the daily note so the owner edits instead of starting
  from blank. Use when the user says "wrap my day", "evening wrap", "close out
  today", or on the owner's configured end-of-day cadence. Drafts only from
  what actually happened in the vault today; leaves honest blanks as prompts
  rather than inventing. Does not handle: the morning setup (use brain-routine-morning),
  filing meeting content (use brain-capture-meeting), the weekly synthesis (use
  brain-routine-weekly), or triaging the inbox (use brain-capture-inbox).
---

# Evening Wrap

## 1. Purpose

This is the end-of-day surface of an operated brain: the moment the owner
closes the day by editing a page that already knows what happened, instead of
staring at a blank one and trying to remember it themselves. Recall is the
hard part of a good end-of-day note; this skill does the recall by reading
what the vault already recorded today, and leaves the owner only the easier
job of correcting and filling small gaps.

The primary user is a business user in Claude Desktop or Cowork. Nothing here
requires them to hear the words git, shell, repository, PARA, YAML, or
frontmatter; they just say "wrap my day" and get today's note back with the
evening half filled in.

## 2. Process

1. **Establish the brain map first**, the same opening move every operator
   skill makes: call `brain-core-map` and work from its named fields rather than
   guessing at or hardcoding a path. This skill needs `daily_notes` (where
   today's note lives), `projects_root` and `areas_root` (to find what
   changed today), and `operator_config` for its `quiet_zones` list. If the
   map reports the vault isn't builder-shaped, no recognizable structure and
   no `brain.yml`, stop there and route the owner to `brain-setup-convert` or
   `brain-setup-new` as `brain-core-map` itself would; do not press on or invent a
   structure. From this point forward, this skill never reads, lists, or
   summarizes anything under a path named in `quiet_zones`, at any step
   below.

2. **Open today's daily note.** Look for it under `daily_notes` using
   whatever pattern the vault already follows. If it exists, whether
   `brain-routine-morning` wrote it earlier today or the owner started it themselves,
   work from it as it stands. If no note for today exists yet, say so and
   offer to create one before doing anything else; if the owner declines,
   stop, since there is no page to wrap. A newly created note gets the
   standard frontmatter for a written output (`type`, `created`, `tags`,
   `related`) per the builder's conventions, which the owner never needs to
   see.

3. **Scan what actually happened today**, skipping silently over anything
   under a quiet zone: notes modified today under `projects_root` and
   `areas_root`, including any meeting notes `brain-capture-meeting` filed for
   today. This is the evidence base for every section below; nothing gets
   drafted from memory or inference about what "probably" happened.

4. **Draft the four evening sections** from that evidence (see section 3
   below), then **append them to the end of today's note**, after whatever
   is already there. If the note carries `brain-routine-morning`'s four morning
   headings, `## Top 3`, `## Decisions Due`, `## Stale & Aging`, and
   `## Notes`, this skill never edits, reorders, or removes a word of them;
   it only adds new headings after the last one. The owner's own `## Notes`
   section stays exactly as they left it.

5. **Re-running is safe.** If brain-routine-evening has already run today, refresh
   its four sections in place from the day's fuller evidence rather than
   appending a second copy of them.

## 3. Sections drafted

Exactly these four headings, in this order, drafted fresh each time and
never renamed: `brain-routine-weekly` and `brain-track-threads` read `## Decisions Made`
and `## Follow-ups` by this exact name later, so the headings themselves are
part of the contract, not just their content.

- `## Decisions Made`: one entry per decision found in today's evidence,
  each with a one-line context and a wikilink back to the source note it
  came from.
- `## Follow-ups`: one entry per open commitment, each phrased as a promise,
  who owes what, and by when if a date surfaced; never a vague task with no
  owner. When drafting or refreshing this section, keep every existing line that
  starts with "- Handed to" exactly as it is, and never remove or rewrite it.
- `## Quick Captures`: loose observations that surfaced today and belong
  somewhere but weren't filed yet, each with a proposed destination (a
  project, an area, or the inbox) so the owner can approve the filing
  rather than hunting for a home themselves.
- `## Reflection`: two short prompts left unanswered for the owner, for
  example "What moved today?" and "What's stuck?". This skill never
  answers them on the owner's behalf.

## 4. Honesty rule

Nothing in any of the four sections is invented. When today's evidence gives
a section nothing to report, that section still appears, empty of drafted
content, with a single italic prompt line in its place, for example *no
decisions captured today, add any I missed*, and never a fabricated entry
manufactured to fill the space.

## 5. Usage log

When the run ends, whether or not anything was written, append one line to
`Dashboards/Usage.md`, found through the map's `dashboards` field:
`- YYYY-MM-DD HH:MM · brain-routine-evening`, in 24-hour local time. If the file is missing,
create it from the `usage-log.md` reference in brain-setup-routines with
`Class: none`. Append only. Record nothing but the date, the time and this
skill's name.

## 6. Portal progress signal

When the run ends, if the portal's `personal-second-brain__record_signal` tool
is available in this session, call it once as the `portal-signal.md` reference
in brain-setup-routines describes, with `signal` set to `brain-routine-evening`.
Otherwise nothing happens: say nothing about it and carry on.
