---
name: brain-track-dashboards
description: >
  Build and refresh the owner's dashboards: a Home page to open every
  morning, one dashboard per domain (each business and personal life), an
  Inbox Health view, and a Rhythm view showing which routines ran and which
  were missed. Use when the user says "refresh my dashboards", "build my
  dashboards", "update Home", "how is my brain doing", or at the end of a
  scheduled morning brief or weekly review. Dashboards are plain markdown
  views regenerated from the vault; they never hold a fact that is not in an
  ordinary note, and the owner's own writing outside the generated sections
  is never touched. Does not handle: the daily note (use
  brain-routine-morning), the action list (use brain-track-actions), the
  open-loop ledger (use brain-track-threads), or the usage log itself.
---

# Dashboards

## 1. Purpose

Owners stop using a brain when they do not know where to look. Dashboards
answer that: one note to open each morning, and one per part of their life,
each showing what is active, what has gone quiet, and what is waiting. They
work in Obsidian or any markdown editor, with no plugins, because they are
plain notes this skill rewrites.

Per `brain-core-rules` convention 9, a dashboard is a view. Every line on
it links to the ordinary note that holds the fact.

## 2. Process

1. **Map first.** Call `brain-core-map`. This skill needs every root field,
   `daily_notes`, `dashboards` (create the folder and its `Dashboards.md`
   index if "none"), and `operator_config` (`focus`, `quiet_zones`,
   `schedules`). Never read, count, list or link anything inside a quiet
   zone; a quiet zone is not even mentioned as excluded.
2. **Find the domains.** Domains are hub notes under `areas_root` tagged
   `domain`. If none are tagged, use `focus.areas`; if that is empty, use
   every top-level Area. Say once, in an attended run, that
   `brain-setup-activate` can set domains up properly.
3. **Gather.** From frontmatter and file dates: active projects and the last
   time anything in each changed, meetings in the last 14 days, inbox items
   and their ages, the Action List's Today tier, Open Threads entries,
   each domain hub's `## Context` section, `Capture Log.md`, `Inbox
   Review.md`, and `Dashboards/Usage.md`.
4. **Write each dashboard** (section 3). Each generated section sits between
   `<!-- brain:auto start -->` and `<!-- brain:auto end -->`. On refresh,
   replace only what is between the markers. Anything the owner wrote outside
   them is kept exactly. A new dashboard starts with the frontmatter for a
   written output (`type: note`, `created`, `tags: [dashboard]`, `related`)
   and a one line note that the marked section refreshes automatically.
5. **Update `Dashboards.md`** so its index lists every dashboard.

Missing inputs are normal, not errors: no Action List yet means the Home
section says "No action list yet: say 'update my action list'." Never
invent content to fill a section.

## 3. The dashboards

**Home** (`Home.md`), the front door:

- Refreshed time.
- **Today**: link to today's daily note (or "not yet created"), the Action
  List's Today items (up to five), and today's meetings if the morning brief
  listed them.
- **Domains**: one line per domain: link to its dashboard, active project
  count, last activity date, and a "quiet" flag when nothing in it changed
  in 14 days.
- **Inbox**: item count, oldest item's age, and a link to `Inbox Review`
  when a drafted plan is waiting.
- **Waiting on others**: count and link to Open Threads.
- **This week**: link to the latest weekly review.

**<Domain> Dashboard** (`<Domain> Dashboard.md`), one per domain:

- Link to the hub, and its "What matters now" lines quoted from `##
  Context` (or a prompt to fill them in).
- **Active projects** linked to this domain: name, status, last touched.
- **Recent meetings**: last 14 days, newest first, up to ten.
- **Open loops** from Open Threads linked to this domain or its projects.
- **Gone quiet**: projects and sub-areas untouched for 21 days.
- **People**: the domain's people notes most linked from the last 30 days.

**Inbox Health** (`Inbox Health.md`): counts by age (0 to 6 days, 7 to 13,
14 and older, matching `brain-capture-inbox`), counts by source (manual,
meetings, email, slack, crm), items marked as needing a home, and the date
of the last triage.

**Rhythm** (`Rhythm.md`): each entry in `schedules` with its last run from
`Usage.md` and a "missed" flag when it should have run since and did not;
days in the last 14 without a daily note; each source's last capture from
the Capture Log. A one line plain explanation when something is missed:
usually the computer was asleep or the app was closed.

A vault with one domain gets Home, that domain's dashboard, Inbox Health
and Rhythm; never invent domains to fill the set.

## 4. Safety

- Rewrite only between markers, only in the dashboards this skill owns.
  Never edit an ordinary note.
- Never delete a dashboard. A domain that no longer exists keeps its
  dashboard with a single generated line saying so, until the owner removes
  it.
- Counts and dates come from the vault; nothing is estimated.

## 5. Usage log

When the run ends, append `- YYYY-MM-DD HH:MM · brain-track-dashboards` to
`Dashboards/Usage.md`, found through the map's `dashboards` field, in
24-hour local time. If the file is missing, create it from the
`usage-log.md` reference in brain-setup-routines with `Class: none`.

## Examples

**Example input:**
> Refresh my dashboards.

**Example output:**
Home shows three Today items, three domains (the day job active with 4
projects, the side business flagged quiet for 16 days, Personal active),
seven inbox items with the oldest at 9 days and a filing plan waiting, and
two people owing replies. Each domain dashboard lists its projects, recent
meetings and loops. Rhythm flags Tuesday's morning brief as missed. The
owner's own "Notes to self" section at the bottom of Home is untouched.
