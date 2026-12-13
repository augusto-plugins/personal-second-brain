# Company source

The company source is the owner's company Second Brain: meetings, action items,
ROI signals and attendees that the whole company's recorded calls produce. It is
optional. A brief without it is a complete brief from the owner's own notes.

This file defines four asks. `brain-ask-topic` only ever uses these four, so a
different company brain, or a hosted one later, can stand in by answering the
same asks.

## Is one connected?

A company source is connected when the session has tools whose names end in
`entities_lookup`, `meetings_get_list`, `meetings_get_action_items`,
`signals_get_list` and `meetings_get_attendees_batch`. Match on the end of the
name only. The part before it (the server's prefix) changes from session to
session and from company to company. If any of the five is missing, treat the
company source as not connected and say nothing about it in the brief.

If more than one server has a full set of the five, pick one server and use
its tools for every call in the brief; never mix servers within a brief. If
they appear to be different companies, ask the owner once which one to use.

## Reading results

Each tool answers with its rows as a list under `results`; some servers nest
it as `data.results`. Read whichever is present, for every tool.

## The four asks

### 1. Who is this

Find the company-brain organization for the subject.

- Call `entities_lookup` with `name` set to the subject's company (for a person,
  the company their note names on its `**Company:**` line or in `related:`; for
  a project, the company it serves; for a company, its own name) and `type`
  set to `organization`. When nothing matched in the owner's notes, the lookup
  may use the name exactly as the owner said it.
- One result: that is the organization. Use its `name` exactly in every later call.
- More than one: name them to the owner and ask once which one, before
  gathering anything else.
- None: there is no company-brain match. Carry on from the owner's notes only
  if they matched, and use the fixed no-match line from `SKILL.md`. If nothing
  matched in the owner's notes either, stop as `SKILL.md` step 4 says.

### 2. Recent meetings

Call `meetings_get_list` with `organization_name` set to the organization's
name, `limit` set to 5 and `sort_by` set to `meeting_date`, so the newest
meetings come first. Keep each meeting's id, title and date. Never show an id
to the owner. Meetings carry no recording link unless the tool returns one for
that meeting.

### 3. Open action items

Call `meetings_get_action_items` with `meeting_ids` set to the ids from recent
meetings and `limit` set to 20. Each item has an `assignee`, a `description`
and a `link`. The `link` arrives ready-made, as a jump into the recording
(`[~40:47 into recording](...)`) or as `[View Recording](...)` when the moment
could not be found. Print it exactly as given at the end of the item's line.
When `link` is null, print nothing in its place. Never build a link yourself.
The company brain does not track whether an item is done, so every company
item is "status unknown" unless the owner's notes say otherwise.

**Matching against the owner's notes.** A company item and a vault thread or
follow-up are the same promise when they name the same person or company, the
same action (the main nouns and verbs agree, for example "send revised SOW"),
and the date of the meeting the company item came from is within 7 days of the vault entry's date (its due date when it has one, otherwise the date it was opened or written down). Show the promise once, from
the vault, because the vault carries its status.

For meeting prep, also call `meetings_get_attendees_batch` with the same
`meeting_ids`, `dedupe` set to `true` and `external_only` set to `true`, so the
owner's own colleagues and repeat names drop out. Read `unique_people` when it
is present, using each person's `display` as given; otherwise read the lists
keyed by meeting id. These are the people who usually attend, not a list of
who is in the coming meeting: `SKILL.md` labels them "usually attends."

### 4. Signals

Call `signals_get_list` with `organization_name`, `signal_category` set to
`realized`, `limit` set to 5, and `include_meeting_name` and
`include_meeting_date` set to `true`. A signal counts as proof only when its
`signal_category` is `realized`; check each one even after the filter, in case
a server ignores it. A signal whose `signal_category` is `prospective` is never
shown as proof. In meeting prep, show up to three realized signals, putting
those whose `dimension` is `financial` first, using each signal's `display`
text as given.

## When a call fails

If any call returns an error, including the first lookup, the owner declines
permission for a tool, or the tools stop answering partway, stop asking the
company source, keep everything already gathered from the owner's notes, and
use the fixed "didn't answer" line from `SKILL.md`. Never retry in a loop and
never guess at what the company brain would have said.
