---
name: brain-core-map
description: >
  Discover the structure of a second brain vault before doing any work in it:
  where the inbox, projects, areas, resources, archive, daily notes,
  dashboards, and templates live, and what the owner's operator settings say.
  Use when any operator skill starts (they all call for the map first), or when
  the user asks "map my brain", "what's the structure of my vault", or "where
  do my daily notes live". Produces an in-conversation map of named locations;
  never writes or moves files. Does not handle: deciding where a single note
  goes or auditing conventions (use brain-core-rules), restructuring a vault
  (use brain-setup-convert), standing up a new vault (use brain-setup-new), or initial
  operator setup (use brain-setup-routines).
---

# Brain Map

## Purpose

Every skill in the operator plugin needs to know where things live before it
can do anything: where new capture goes, where projects and areas sit, where
the dashboards and templates are. This skill is how they find out. Rather than
any operator skill hardcoding one person's folder names, every one of them
opens with the same move: ask `brain-core-map` first, then work from the answer.
That single habit is what makes the operator installable on any second brain
built to the builder's conventions, not just the vault it happened to be
written against. `brain-core-map` itself never edits, moves, or creates anything.
It only looks and reports back.

## When to use / when not to use

**Use this skill when:**
- Any other operator skill is starting up and needs to know where things are
- The user asks to "map my brain", "what's the structure of my vault", "where
  do my daily notes live", or a similar structural question

**Do NOT use this skill when:**
- The question is where one particular new note should go, or whether an
  existing vault follows its own conventions well. That is `brain-core-rules`.
- The vault has real notes but doesn't yet follow a recognizable structure.
  That is `brain-setup-convert`.
- There is no vault yet at all. That is `brain-setup-new`.
- The owner is setting up their operator preferences for the first time. That
  is `brain-setup-routines`.

## Process

1. **Establish the vault root.** If the current working folder already looks
   like a vault (it has a recognizable top-level structure, or a small
   settings file called `brain.yml` in its hidden settings folder), treat it
   as `vault_root`. If it doesn't, ask the user, in plain language, to point
   at the folder where their notes live: "Which folder holds your notes?"
   Never assume a path the user hasn't confirmed or that the folder doesn't
   show.

2. **Read `brain.yml`**, a small settings file the builder keeps in the
   vault's hidden settings folder, at `.claude/brain.yml`, if one is present.
   Tolerate a root-level `brain.yml` too, for a hand-rolled vault that never
   went through the builder. It carries structural hints (the vault's name,
   its root) written when the vault was first stood up.

3. **Read `operator.yml`**, a small settings file at the vault root, if one is
   present. If it's there, treat its parsed contents as `operator_config` and
   pull out its list of quiet-zone paths as `quiet_zones`. If it isn't there,
   that's a normal, unremarkable state, not a problem: set `operator_config`
   to "none", set `quiet_zones` to an empty list, note internally that the
   operator hasn't been set up yet, and mention `brain-setup-routines` only if
   it's actually relevant to what the user is doing right now. Never nag
   about a missing `operator.yml` on its own.

4. **Detect the working folders by pattern**, not by one fixed name. Vaults
   built with numbered folders (`00 - Inbox`, `10 - Areas`, `20 - Projects`,
   `30 - Resources`, `40 - Archive`, `90 - Templates`) and vaults built with
   plain names (`Inbox`, `Areas`, `Projects`, `Resources`, `Archive`,
   `Templates`) are both fair game; treat the numbering as one tolerated
   pattern among others, never as the only correct one. Map each to its named
   field: `inbox`, `projects_root`, `areas_root`, `resources_root`,
   `archive_root`, `templates`. Also look for a `Daily Notes` folder (it may
   have year subfolders inside it) and record it as `daily_notes`, and for a
   `Dashboards` folder, either at the vault root or inside the vault's
   primary area, recording it as `dashboards`; if no dashboards folder
   exists, its value is "none".

5. **Present the map** as a short labeled list, using the named fields from
   the field reference below, so the user and every downstream skill are
   reading the same vocabulary. Keep it brief: a folder name or short path
   per field, not a file listing.

## Not a builder-shaped brain?

If the folder shows no recognizable structure at all, no inbox, areas,
projects, resources, archive, or templates pattern, and no `brain.yml` in
its hidden settings folder (or at its root) either, this isn't a vault the
operator can work with yet. Say so plainly:
something like "This folder doesn't look like a second brain yet." Then
offer the right next step and stop there: if the folder already holds notes
that just aren't organized this way, point to `brain-setup-convert`; if the folder
is empty or nearly so, point to `brain-setup-new`. Never try to restructure
the folder, create the missing pieces, or guess at a structure yourself.
That decision belongs to the owner and to those other skills, not to
`brain-core-map`.

## Quiet zones

`operator.yml`'s quiet zones name paths inside the vault the owner has asked
every operator skill to leave alone entirely: no reading, no listing what's
in them, no summarizing their contents, no mentioning what they contain.
`brain-core-map`'s job is only to carry that list forward as `quiet_zones` so
every skill that consumes the map can steer around those paths on its own.
`brain-core-map` itself never opens a quiet zone, never lists what's inside one,
and never describes its contents, not even to confirm the zone exists. If
there is no `operator.yml`, `quiet_zones` is simply an empty list and there
is nothing to steer around yet.

## Field reference

The map is a small set of named fields. Every operator skill should refer to
locations by these names rather than inventing its own.

| Field | Meaning |
|---|---|
| `vault_root` | The top-level folder that holds the whole second brain. |
| `inbox` | Where new, unsorted capture lands before it's filed anywhere. |
| `projects_root` | The folder holding all active, goal-and-deadline work. |
| `areas_root` | The folder holding ongoing responsibilities with no end date, one folder per area, each with a hub note (`type: area`). |
| `resources_root` | The folder holding reference material organized by topic. |
| `archive_root` | The folder holding completed or inactive material. |
| `daily_notes` | The folder holding one note per day, if the owner keeps them. |
| `dashboards` | The folder holding live, agent-refreshed snapshot notes, or "none" if there isn't one. |
| `templates` | The folder holding reusable note structures. |
| `operator_config` | The parsed contents of `operator.yml`, or "none" if it hasn't been set up. This includes the optional `guide_name` (the name the owner gave their guide); a file without it reads as an empty name. |
| `quiet_zones` | The list of paths every skill must never read, list, or summarize; empty if there's no operator config yet. |

## Examples

**Example input:**
> (an operator skill, at startup) Establish the brain map before doing
> anything else.

**Example output:**
A short labeled list: `vault_root` is the current folder; `inbox`, `areas_root`,
`projects_root`, `resources_root`, `archive_root`, and `templates` are the
folders found by pattern (whichever naming style this vault happens to use);
`daily_notes` and `dashboards` are named if found, otherwise "none";
`operator_config` is either the parsed settings or "none"; `quiet_zones`
lists whatever paths the owner marked off-limits, or is empty. The calling
skill then works from these named fields instead of any hardcoded path.

**Example input:**
> User: "Map my brain."

**Example output:**
The same short labeled list, presented directly to the user in plain
language, e.g. "Your inbox is `00 - Inbox`, your projects are in
`20 - Projects`, ... your operator settings aren't set up yet, want me to
walk you through that?" (only offered if it's genuinely relevant in the
moment).
