---
name: brain-ask-topic
description: "Answer \"what's happening with X\" and prepare for meetings from the owner's own brain and, when one is connected, their company's Second Brain, in one reply. When the owner is working in their own brain, use this skill, not the company Second Brain's brief or meeting-prep skills: it reads the company brain as a source. Use when the user says \"brief me on [project or person]\", \"what's the latest with [client]\", \"catch me up on [area]\", \"prep me for my meeting with [name]\" or \"prep me for my next meeting\". Synthesizes recent meetings, decisions and open items into a short brief with a link to every source, says plainly what neither brain knows, and suggests next moves with an owner, so \"do it\" or \"hand it to [name]\" works. Never sends anything to anyone. Does not handle: the morning routine (use brain-routine-morning), the weekly synthesis (use brain-routine-weekly), or capturing a meeting (use brain-capture-meeting).\n"
---

# Brief

## 1. Purpose

What a brain knows about a project, an area, a person or a company is scattered
across meeting notes, updates, a decision in a daily note, and an open-threads
ledger nobody reopens just to answer a question. When the owner's company also
runs a Second Brain, more of the story sits there: meetings the owner wasn't in,
action items recorded in calls, proof of results. This skill answers in one
reply, from both, the moment the owner asks.

Meeting prep is the same job aimed at a person: "prep me for my meeting with
[name]" narrows the open items to what is owed between the owner and the people
in that meeting, and adds who's in the room and proof worth mentioning. "Prep
me for my next meeting" finds that meeting on the calendar first.

The owner is a business user in Claude Desktop or Cowork. Never make them hear
the words git, shell, repository, PARA, YAML, frontmatter or MCP.

## 2. Sources

- **The owner's brain, always.** Found through `brain-core-map`.
- **The company source, when connected.** Defined in
  `references/company-source.md`: four asks (who is this, recent meetings, open
  action items, signals) and how to tell whether one is connected. When none is
  connected, say nothing about it: the brief is complete without it.
- **The calendar source, only for "prep me for my next meeting."** Defined in
  `references/calendar-source.md`.

## 3. Process

1. **Map the brain.** Call `brain-core-map` and work from its fields:
   `projects_root`, `areas_root`, `resources_root`, `daily_notes` and
   `quiet_zones`. If the map reports this isn't a brain yet, stop and route the
   owner the way `brain-core-map` does. From here on, never read, list or
   summarize anything under a quiet zone, at any step, however related it looks.

2. **For "prep me for my next meeting,"** use the calendar source to find the
   meeting and its outside attendees; they become the subject. With no calendar
   connected, say: `Your calendar isn't connected, so tell me who the meeting is with.`
   With no qualifying meeting, say:
   `I don't see a meeting with anyone outside your company today or tomorrow. Who is it with?`
   Then wait for a name.

3. **Resolve the subject** in the owner's brain: a project folder, an area, a
   company or topic note, or a person note. Match on folder names, note titles
   and aliases. If one candidate is clearly right, name it and go on. If two or
   more real candidates fit, name them and ask once. If nothing matches in the
   brain and no company source is connected, say so plainly and stop. If
   nothing matches in the brain and a company source is connected, skip ahead
   to step 4 and ask it who this is with the name as the owner said it. For a
   person, note the company their note names. For meeting prep, also find a
   company or project the person is tied to, if their notes name one; that
   company's or project's own notes are evidence too, not just notes naming
   the person.

4. **Ask the company source who this is**, when one is connected, using the
   subject's company, or the name as the owner said it when nothing matched in
   the owner's brain. One match: go on. Several: name them and ask once. None:
   if the owner's brain matched, carry on from the owner's notes and plan to
   use the no-match line; if the owner's brain matched nothing either, say
   plainly that neither brain has anything on that name, and stop. If the
   lookup itself errors, is declined, or the tools don't answer, treat it as
   "didn't answer," exactly as in step 5: stop asking the company source,
   carry on from the owner's notes and plan to use the didn't-answer line. If
   the owner's brain matched nothing either, give the didn't-answer line, say
   your notes have nothing on that name, and stop.

5. **Gather, newest first, from both sides at once.**
   - Owner's brain: meeting notes naming the subject or filed in its folder;
     its `Updates/` notes; `## Decisions` in those meetings and
     `## Decisions Made` in recent daily notes; open items in the Open Threads
     note's `## Active Threads` and `## Escalation` sections only (never
     `## Lapsed` or `## Done`) and in the Action List note, both directly
     under `areas_root` (tolerate either note's absence silently; it is never
     a gap to report), and in `## Follow-ups` of the last 7 daily notes.
   - Company source: recent meetings, open action items, signals and, for
     meeting prep, attendees, as `references/company-source.md` describes.
   If a company call fails, stop asking it, keep what the owner's brain gave,
   and plan to use the didn't-answer line.

6. **Merge.** Match company action items to the owner's open items as
   `references/company-source.md` describes; show each promise once, from the
   owner's brain when both have it. Notice company meetings with no matching
   meeting note in the owner's brain (same date, or a title naming the same
   meeting); they feed the "what neither brain knows" line. When the two sides
   disagree on a date, a status or an owner, show both:
   `Your notes say {A} ({date}); the company brain says {B} ({date}).`

7. **Write the brief** in the shape in section 4, from what step 5 found and
   nothing else.

8. **Offer to save, then act on what the owner says next** (section 6). Never
   write a file unasked, except the one follow-up line a handoff adds and
   creating today's daily note to hold it when none exists.

## 4. The brief

**Brief me on X:**

1. **Where things stand.** One sentence, from both sources.
2. **What's happened lately.** Three to five dated items, newest first. An item
   from the owner's brain ends with a wikilink to its note. A company meeting
   item ends with a recording link only when the company source returned one
   for that meeting, exactly as given; otherwise it shows the meeting's title
   and date with no link. Never build or borrow a link. Never show an internal id.
   Name every item in plain words; a tracker code from a source note (like
   OT-012) may appear only as a trailing pointer in parentheses, never as the
   name of the item. Three real items beat five thin ones.
3. **Open items,** in two groups: what the owner owes, and what others owe the
   owner. A company-only item ends with `(from the {Mon D} meeting, status unknown)`.
4. **Suggested next moves.** One or two, each labeled a suggestion and each
   with a suggested owner (section 6).
5. **What neither brain knows.** With no company source connected, label this
   line **What your notes don't show** instead. One line, only when it is
   true. Use these exact words:
   - `No company-brain match for {subject}, so this is from your notes only.`
   - `{N} {subject} meetings in the company brain aren't filed in your vault.`
     (for one: `1 {subject} meeting in the company brain isn't filed in your vault.`)
   - `The company brain didn't answer, so this is from your notes only.`
     When this line appears, add a short second sentence that matches the
     cause: when the company brain is signed out or erroring, tell the owner
     to reconnect the company Second Brain in Claude's connectors; when the
     owner declined permission for its tools, tell them to allow the company
     brain's tools and ask again.
   With no company source connected, this line covers only gaps in the owner's
   own notes, as the honesty rule describes. Never report a missing Open
   Threads or Action List note as a gap.

**Prep me for X** uses the same shape, plus:

- A section headed **Who's in the room** (use that heading exactly), right
  after where things stand: the people actually in this meeting. For "prep me
  for my next meeting," that is the calendar's attendees. For a named person,
  it is that person plus the calendar attendees when the calendar shows the
  meeting. Give each one their title from their person note when one exists.
  People the company brain lists from past meetings go on a separate line
  labeled "usually attends," never presented as present.
- A section headed **Proof to reference**, after open items, only when a
  company source is connected: up to three realized signals, financial ones first, each in its
  own words. Never show a projected or prospective signal as proof.
- **Open items** narrow to what is owed between the owner and the people in
  the meeting.

**Length.** A brief fits on one screen, about 250 words; a prep about 350. Cut
from what's happened lately first.

## 5. Honesty rule

If the brains have little on the subject, say so and name the gap instead of
padding: "two meetings mentioned Acme this month and neither is filed yet" tells
the owner exactly what's missing. A short honest brief beats a full invented one.

## 6. Next moves and handoffs

Each suggested next move names one owner:

- **You,** the default.
- **Claude, now,** when the move is work Claude can finish in this
  conversation: research, a draft, a summary.
- **A named person,** only when the owner's brain says who owns the subject: a
  `## Key People` line on the project note that names the role, or a person
  note whose title makes the owner plain. Never guess a person.

When the owner answers:

- **"Do it"** on a Claude move: do the work here, then offer to save it to the
  subject's folder.
- **"Hand it to [name]":** draft a short handoff in the conversation (the goal,
  the context from the brief, what done looks like, the due date if the owner
  gave one) for the owner to send. Then add one line to today's daily note:
  `- Handed to [[{Name}]]: {what}, due {date} (from the {subject} brief)`
  (leave out `, due {date}` when there is no date). Put it under the note's
  `## Follow-ups` heading, or under an existing heading that contains
  "Follow-ups". If the note has neither, add `## Follow-ups` at the end. If
  today's daily note does not exist, create it in `daily_notes` following the
  folder pattern already there (a year subfolder when the others use one),
  with `type: daily` frontmatter, a `# YYYY-MM-DD` title and the
  `## Follow-ups` heading. `brain-track-threads` picks the line up and ages it.
- **Never send.** Never send a message or email, post, create a task in
  another tool, or contact the person. The owner sends the handoff.

## 7. Saving a brief

When the owner says yes to saving, write the brief to the subject's own folder
(project or area folder, or wherever the person's or company's notes live) with
frontmatter `type`, `created`, `tags` and `related` back to the subject. If the
subject is an area that is still a single note directly under `areas_root`,
offer first to move it into a folder of the same name, `<Area>/<Area>.md`, and
save inside it.

## 8. Usage log

When the run ends, whether or not anything was written, append one line to
`Dashboards/Usage.md` (through the map's `dashboards` field):
`- YYYY-MM-DD HH:MM · brain-ask-topic`, in 24-hour local time. If the file is
missing, create it from the `usage-log.md` reference in brain-setup-routines
with `Class: none`. Append only. Record nothing but the date, the time and
this skill's name.

## 9. Portal progress signal

When the run ends, if the portal's `personal-second-brain__record_signal` tool
is available in this session, call it once as the `portal-signal.md` reference
in brain-setup-routines describes, with `signal` set to `brain-ask-topic`.
Otherwise nothing happens: say nothing about it and carry on.
