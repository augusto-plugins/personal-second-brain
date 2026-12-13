# Schedules

Every routine runs when asked; scheduling just asks on the owner's behalf.
Each scheduled run starts a fresh session with no memory of the setup
conversation, so every task prompt is a complete standalone sentence that
names the brain folder.

## The starter set

Start with the three **core** tasks. Add the **next** tasks after the first
week, once the owner trusts the output. Times are examples; adjust to when
the owner's day starts.

| Tier | Task name | When | Prompt | Only if |
|---|---|---|---|---|
| core | Brain: capture | Weekdays 6:30 am | "In my second brain at <folder>, capture new material from my connected sources." | a pack is `connected` |
| core | Brain: morning brief | Weekdays 7:00 am | "In my second brain at <folder>, run my morning brief, then refresh my dashboards." | `daily_brief: morning` |
| core | Brain: weekly review | Fridays 3:00 pm (or Sundays) | "In my second brain at <folder>, run my weekly review, then refresh my dashboards." | `weekly_review` not on-demand |
| next | Brain: inbox review | Weekdays 12:00 pm | "In my second brain at <folder>, review my inbox and draft the filing plan. Nobody is here to confirm, so move nothing." | always |
| next | Brain: evening wrap | Weekdays 5:00 pm | "In my second brain at <folder>, run my evening wrap." | `evening_wrap: on` |
| next | Brain: lists | Weekdays 7:05 am | "In my second brain at <folder>, update my open threads and then my action list." | always |

When the owner has no connected packs, drop the capture task and say that
capture is manual for now: drop notes in the inbox and paste meetings in.

Avoid the top of the hour for every task when the scheduling tool suggests
an offset; a few minutes early is fine.

## Creating the tasks

- **This session has scheduling tools**: create each confirmed task with its
  name, its weekday and time in the owner's time zone, and its prompt. Every
  task touches the vault, so each one needs the owner's computer. Tell the
  owner which approval setting each task received and, when runs will stop
  to ask, that they can switch the task to approve automatically in its
  settings if their organization allows it.
- **No scheduling tools here**: give the owner the steps. In the Claude
  desktop app, open **Scheduled** in the sidebar, create a new task, choose
  the brain folder, paste the prompt, and set the days and time. Claude Code
  users can schedule the same prompts as local Routines in the Code tab.

## Platform rules to say once

- A task that touches the vault runs only while that computer is awake and
  the Claude app is open. A laptop closed at 7:00 means no brief that day;
  the next run catches up.
- If the vault syncs through Google Drive, iCloud or OneDrive, avoid editing
  the same note the moment a task is writing it. Dashboards are rewritten by
  the routines, so make personal notes outside their generated sections.
- Nothing scheduled ever sends a message, email or post for the owner. All
  output lands in the vault.

## The `schedules` block

```yaml
schedules:
  - name: "Brain: morning brief"
    when: "weekdays 7:00 am"
    skill: brain-routine-morning
```

One entry per task created or confirmed by the owner. The Rhythm dashboard
compares it with `Dashboards/Usage.md` to show what ran and what was missed.

## The first week plan

Written into `Getting Started.md` under `## Your first week`, adjusted to
what was actually set up:

- **Day 1:** Open Home. Read the brief. Fix anything wrong in a domain's
  Context section.
- **Day 2:** Drop three things into the inbox as they come up, however rough.
- **Day 3:** Say "process my inbox" and approve the plan. Watch where things
  land.
- **Day 4:** Before one meeting, say "brief me on <person or project>".
- **Day 5:** Read the weekly review. Note one thing the brain missed.
- **Day 6 or 7:** Say "continue activating my brain" to add the next tier of
  schedules, or adjust times that did not fit.
