---
name: brain-capture-meeting
description: >
  Turn a pasted meeting transcript, summary, or rough notes into a proper
  meeting note filed with the right project or area: attendees, summary,
  decisions, and action items, linked into the brain. Use when the user
  pastes meeting content and says "capture this meeting", "file these meeting
  notes", "write this up", or names a meeting to file. Vault-only today: content is pasted
  in; a connected meeting recorder automates this later but is never
  required. Never files meetings into the inbox. Does not handle: prepping
  for an upcoming meeting (use brain-ask-topic), tracking the action items over time
  (use brain-track-threads), or triaging other inbox content (use brain-capture-inbox).
---

# Meeting Capture

## 1. Purpose

A meeting is the highest-value thing a brain ever captures: it is where
decisions actually get made and where commitments actually get owed, and it
is also the easiest capture to lose, because the moment it ends everyone
moves on to the next thing and the transcript sits untouched in a chat
window or a recorder's export. This skill exists so filing a meeting is
cheap enough that it always happens: the owner pastes what they have,
whatever shape it is, a raw transcript, a recorder's summary, or their own
rough notes, and gets back one proper note, attached to the right project,
with the attendees, the summary, the decisions, and the action items
already pulled out. One skill, one paste, done.

The primary user is a business user in Claude Desktop or Cowork. Nothing in
this skill requires them to hear the words git, shell, repository, PARA,
YAML, or frontmatter; they just paste in what they have and say "capture
this meeting."

## 2. Process

1. **Establish the brain map first**, the same opening move every operator
   skill makes: call `brain-core-map` and work from its named fields rather than
   guessing at or hardcoding a path. This skill needs `projects_root` and
   `areas_root` (the candidate homes for the meeting note), `inbox` (only so
   it can be certain never to use it, see section 4), and `operator_config`
   for `quiet_zones`. If the map reports the vault isn't builder-shaped, no
   recognizable structure and no `brain.yml`, stop there and route the
   owner to `brain-setup-convert` or `brain-setup-new` as `brain-core-map` itself would;
   do not press on or invent a structure. From this point forward, this
   skill never reads, lists, or summarizes anything under a path named in
   `quiet_zones`, including if a quiet zone sits inside a project or area
   this skill would otherwise file into.

2. **Identify the project or area the meeting belongs to** from what was
   actually pasted: attendee names, a client or company name, a project
   name, or the subject the conversation is plainly about. Check
   `projects_root` and `areas_root` for a folder that matches (every project
   and every area is a folder, and an area's sub-areas count too). If one
   candidate is clearly the right home, say which one and proceed; don't
   make the owner confirm something the content already makes obvious. If
   the content is genuinely ambiguous between two or more real candidates,
   ask once, naming the top 2 candidates, and wait for the answer before
   filing anything. Never guess silently and never ask more than once for
   the same meeting.

3. **If no project or area fits at all**, this is not a reason to fall back
   on the inbox; see section 4, the anti-inbox rule, for what happens
   instead.

4. **Create the note** at
   `<project or area folder>/Meetings/YYYY-MM-DD - <Title>.md`,
   using the meeting's actual date and a plain descriptive title drawn from
   the content (the subject discussed, not a generic label like "Meeting").
   If the folder has no `Meetings/` subfolder yet, create it; this
   is normal first-use setup, not something to ask permission for. Give the
   note the standard frontmatter for a written output, `type: meeting`,
   `created`, and `related` linking back to the project or area note, per
   the vault's own conventions; the owner never needs to see or manage that
   part themselves.

   If the area is still a single note sitting directly under `areas_root`
   (a `type: area` note from a vault set up before every area was a folder),
   it has no folder to file into yet. Say so in one line and propose moving
   that note into a new folder of the same name, `<Area>/<Area>.md`; it
   keeps its name, so every link to it still resolves. Once the owner says
   yes, move it and file the meeting inside the new folder. If they say no,
   ask where the meeting should go instead; the answer is never the inbox.

5. **Populate the five sections** (`## Attendees`, `## Summary`,
   `## Decisions`, `## Action Items`, `## Raw Notes`) per the extraction
   rules in section 3 below.

6. **Add a wikilink to the new meeting note from the folder's root note**:
   the project's root note or the area's hub note (the note in that folder
   whose frontmatter is `type: project` or `type: area`), if it has one, so
   the meeting shows up from that side too, not only findable by browsing
   `Meetings/`. If there is no root note yet, skip this step silently rather
   than inventing one; a missing root note is not this skill's problem to
   fix.

## 3. Extraction rules

- **`## Attendees`**: everyone named as present in the pasted content, listed
  plainly. If the content doesn't say who was there, leave the section
  present but empty rather than guessing at a roster.
- **`## Summary`**: a short, plain-language account of what the meeting was
  about and what happened in it, grounded only in what the pasted content
  actually says.
- **`## Decisions`**: only explicit decisions, something the content shows
  was actually said or clearly and unambiguously resolved, never a topic
  that was merely discussed or left open. Each decision is attributed to
  whoever made or confirmed it, not written as an unowned fact.
- **`## Action Items`**: real checkbox lines (`- [ ] ...`), not prose,
  because `brain-track-threads` reads this section as open loops and needs
  something it can actually parse. Each item carries an owner when the
  content states one, and a due date when the content states one; when
  either is missing, the checkbox still gets written, just without the part
  that wasn't said.
- **`## Raw Notes`**: the pasted content preserved verbatim, in full, below a
  fold (a clear divider or a collapsible section, whichever the vault's
  note conventions already use), so nothing from the original capture is
  ever lost even after the sections above have distilled it.
- **Nothing invented, anywhere.** If something is unclear, implied but not
  actually stated, or the content simply doesn't say, mark it with a
  question flag for the owner to fill in rather than writing a confident
  guess into the note.

## 4. The anti-inbox rule

A meeting never lands in the inbox. If no project or area fits, propose
creating a project folder or filing under the closest relevant area, and
ask. This
holds even when the owner hasn't said which project the meeting belongs to,
even when the meeting is a one-off with no obvious home yet, and even when
processing it right now would otherwise stall: the answer is always to
propose a real home and ask, never to park it in the inbox as a shortcut.

## 5. Degrade contract

Vault-only today: the owner pastes in whatever they have and this skill
files it the same way it always will; a future meetings pack would automate
this capture straight from a connected meeting recorder, and this skill
never nags about that connector being absent.

## 6. Usage log

When the run ends, whether or not anything was written, append one line to
`Dashboards/Usage.md`, found through the map's `dashboards` field:
`- YYYY-MM-DD HH:MM · brain-capture-meeting`, in 24-hour local time. If the file is missing,
create it from the `usage-log.md` reference in brain-setup-routines with
`Class: none`. Append only. Record nothing but the date, the time and this
skill's name.

## 7. Portal progress signal

When the run ends, if the portal's `personal-second-brain__record_signal` tool
is available in this session, call it once as the `portal-signal.md` reference
in brain-setup-routines describes, with `signal` set to `brain-capture-meeting`.
Otherwise nothing happens: say nothing about it and carry on.
