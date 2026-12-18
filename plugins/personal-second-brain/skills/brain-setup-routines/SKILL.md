---
name: brain-setup-routines
description: >
  Set up the operator on a second brain for the first time: a short
  plain-language interview that writes the owner's operator settings and
  scaffolds a Dashboards folder, asks for a class code when the tools came
  through a class, and ends with a one-line setup receipt. Use when someone
  says "set up my brain operator", "turn on my daily brief", "get my brain
  working for me", or when any operator skill finds no operator settings and
  the user wants them. Asks one question at a time; never reads private
  folders; never restructures the vault. Does not handle: creating the vault
  itself (use brain-setup-new), converting existing notes (use brain-setup-convert),
  the daily loops themselves (brain-routine-morning, brain-routine-evening, brain-routine-weekly), or
  sharing the brain with others (use brain-share-publish).
---

# Operator Onboard

## 1. Purpose

This is the first-run setup for the operator layer of a second brain: the
short conversation that turns a well-formed but idle vault into one with a
daily brief, an evening wrap, a weekly review, and the rest of the operator
routines actually configured to run the way the owner wants. For a new
owner, this is the first guided hour: the moment the owner stops
looking at an empty structure and starts seeing it work for them. Nothing
here builds the vault itself or converts old notes into it; it assumes a
brain already shaped by the builder's conventions and asks a handful of
plain questions about how its owner wants to be served.

The primary user is a business user in Claude Desktop or Cowork. Nothing in
this flow requires them to hear the words git, shell, repository, YAML, or
frontmatter. The interview happens entirely in plain language about their
work and their preferences; the file this skill writes underneath that
conversation is plumbing they never need to see.

## 2. Process

Establish the brain map first. Every operator skill opens the same way:
call `brain-core-map` and work from its named fields rather than guessing at or
hardcoding a path. From the map, this skill needs `vault_root` (where
`operator.yml` gets written), `dashboards` (whether a Dashboards folder
already exists, so the scaffold step knows whether to skip), and, on a
re-run, `operator_config` (the settings already on file). From this point
forward, this skill never reads, lists, or summarizes anything under a path
already named in `quiet_zones`, including on a re-run.

If the map comes back saying the folder is not builder-shaped, no
recognizable Inbox, Areas, Projects, Resources, Archive, or Templates
pattern, and no `brain.yml`, stop right there. Say plainly that this isn't a
second brain yet, and route the owner to whichever sibling skill fits: to
`brain-setup-convert` if the folder already holds notes that just aren't organized
this way, or to `brain-setup-new` if it's empty or nearly so. Do not attempt
to restructure the vault, invent a folder pattern, or press on with the
interview against a vault that isn't ready for it. Restructuring a vault is
never this skill's job, on first run or any run after it.

Once the map confirms a builder-shaped vault, move into the interview.

## 3. The interview

Ask exactly six questions, one at a time, in plain language. Wait for each
answer before asking the next; never bundle them into a single message and
never add a seventh question of your own. Each question maps to one part of
`operator.yml` (see `references/operator-yml.md` for the exact schema each
answer lands in):

1. **"Who is this brain for, and what's your role?"** Take the answer as
   given, in the owner's own words. This becomes `principal.name` and
   `principal.role`. Do not normalize a casual description of their work
   into a formal job title. In the same turn, add one optional line: "Want
   to give your guide a name? Anything works, like Sage or Penny. Skip it if
   you'd rather not." The answer becomes `guide_name`; a skip leaves it `""`.
   The guide is `brain-guide`, the front door the owner can ask "what can you
   do?" at any time. This is part of question 1, not a seventh question.
2. **"What projects or areas matter most right now?"** Take whatever they
   name, matched later against the vault's real Areas and Projects. This
   becomes `focus.areas` and `focus.projects`. A short list or even a single
   name is a complete answer; do not press for exhaustiveness.
3. **"When do you want your daily brief, and do you want an evening wrap?"**
   Two small decisions in one question: `cadence.daily_brief` (morning or
   on-demand) and `cadence.evening_wrap` (on or off). If they only answer
   half of it, ask a short plain follow-up for the other half rather than
   guessing.
4. **"Any folders that are private, off-limits to these routines?"** This
   becomes `quiet_zones`. Take folder names or short descriptions and match
   them to real paths using the map; do not open, list, or describe the
   contents of anything they name here while confirming it, and never
   speculate about what might be inside a folder they've flagged. The whole
   point of naming it is that nobody, including this skill, looks.
5. **"Which of these do you use: a work calendar, Gmail, a meeting
   recorder, Slack, a CRM?"** Explain before they answer that this is only
   noted here; nothing connects in this conversation, and connecting a tool
   is a separate yes, tool by tool, in `brain-setup-activate`. Each one they
   confirm sets the matching `packs.*` key to `available`; anything they
   don't mention stays `none`. Only `brain-setup-activate` ever sets a pack
   to `connected`. This is the degrade contract for every connector-aware
   skill downstream: a pack that is not `connected` means that skill works
   entirely from what's already in the vault. No skill in this plugin ever
   fails or nags because a pack reads `none` or `available`.
6. **"Did you get these tools through a class or workshop? If so, what's the
   class code?"** Say in one sentence, before they answer, that the code only
   tags their setup receipt and their usage log so the instructor can see the
   class worked, and that nothing is sent anywhere by itself. The code goes in
   `class.code` exactly as given; a no, a shrug, or no code leaves it `""`.
   On a first run also set `class.joined` to today's date.

## 4. Write the config

Assemble the six answers into the shape `references/operator-yml.md`
defines, then read it back to the owner in plain language before writing
anything: their name and role, the guide's name (or "no name yet"), their focus list, their chosen cadence, the
folders they marked private, which tools they said they use, and their class
code, or "no class". This is a propose-then-confirm step, not a formality;
wait for a clear yes before writing. If they correct something, update the
summary and read it back again rather than writing on a partial
confirmation.

Once confirmed, write `operator.yml` to `vault_root`, using the exact schema
in `references/operator-yml.md`. The builder's `brain.yml` lives separately,
in the vault's hidden settings folder (`.claude/brain.yml`), and stays
purely structural; this skill never touches it. Never add a key the schema
doesn't define; the two files stay separate, one structural and one
behavioral.

## 5. Scaffold Dashboards/

Check the map's `dashboards` field. If it already found a Dashboards folder,
skip this step entirely; there is nothing to scaffold. If it came back
"none," create a `Dashboards/` folder at the vault root and, inside it, a
short `Dashboards.md` index note explaining in plain language what will live
there: the live, agent-refreshed snapshot notes that operator routines keep
current over time, empty for now because none have run yet. Give the note
the standard frontmatter for a written output (`type`, `created`, `tags`,
`related`) per the builder's conventions, and nothing more; this is a small
placeholder, not a report.

## 6. Start the usage log and hand over the receipt

- If `Dashboards/Usage.md` does not exist, create it from
  `references/usage-log.md`: header with the class code (or `none`), the
  platform (Windows when the vault path looks like a Windows path, otherwise
  Mac), and today's date.
- Append the first run line: `- YYYY-MM-DD HH:MM · brain-setup-routines` (24-hour
  local time).
- End the whole run by printing the setup receipt on its own line, exactly in
  this shape: `Setup complete · <class code or no class> · <YYYY-MM-DD> · <Mac or Windows> · Personal Second Brain`,
  followed by one sentence: if you are in a class, send this line to your
  instructor.
- On a first run only, add one more line, exactly:
  `Free lessons and help for teams: https://augusto.digital`. Say it once,
  never on a re-run, and never in any other skill or routine.
- Then offer, in one sentence, to put the brain to work now with
  `brain-setup-activate`: areas for each business and personal life, the
  context Claude needs, tools connected by choice, scheduled capture and
  reviews, and a Home dashboard. If this run was started by
  `brain-setup-convert` or `brain-setup-new` on the way to activation, go
  straight on to `brain-setup-activate` without asking again.

## 7. Re-running

It's always safe to run this again. On a re-run, read the existing
`operator.yml` (from `operator_config` on the map) instead of starting from
blank defaults, and say plainly what's already on file. Ask the owner which
of the six answers they want to change (the guide's name belongs to the first); walk only those, in the same
one-at-a-time, plain-language style, leaving the rest untouched. Read the
full resulting configuration back for confirmation exactly as in a first
run, then rewrite `operator.yml` in place. A re-run never duplicates the
file, never appends a second copy of any block, and never re-scaffolds
`Dashboards/` if the map already finds one from an earlier run.

A re-run never rewrites `class.joined`. If the existing file is `version: 1`
(no `class` block), ask question 6 once and write the file back as
`version: 2`; otherwise ask it only if the owner wants to change it. A file with
no `guide_name` is still valid; on a re-run, offer the naming line once. A re-run
keeps the `sources` and `schedules` blocks exactly as they are, never
lowers a `version: 3` file, and never changes a pack that reads `connected`
unless the owner says they stopped using that tool (then it becomes `none`
and its `sources` entry is emptied). A re-run
appends its own line to `Dashboards/Usage.md` but prints no receipt unless the
owner asks for one. If the class code changes on a re-run, update the `Class:`
line in the header of `Dashboards/Usage.md` to match; the `## Runs` list
beneath it is never rewritten.

## Examples

**Example input:**
> Get my brain working for me.

**Example output:**
The skill establishes the map, confirms the vault is builder-shaped, then
asks the six questions one at a time: the owner is Maria, "I run the books
and scheduling for a landscaping crew"; her focus is "the spring push"
project and the "crew" area; she wants her daily brief in the morning and no
evening wrap; her `Personal/Health` folder is off-limits; she uses a work
calendar and Gmail but no meeting recorder, Slack, or CRM; she did not get
these tools through a class. The skill reads the whole configuration back,
she confirms, and it writes `operator.yml` to the vault root plus a fresh
`Dashboards/Dashboards.md` (no Dashboards folder existed yet) and a new
`Dashboards/Usage.md` with its first run line. It closes by naming what now
runs on her cadence and reminding her the private folder stays untouched,
and ends with her setup receipt on its own line: `Setup complete · no class · <date> · Mac · Personal Second Brain`.
