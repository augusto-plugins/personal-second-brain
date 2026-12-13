# Usage log reference

`Dashboards/Usage.md` is the operator's run log, the one dashboard every
operator skill (except `brain-core-map`) appends to. It exists so an owner can see
how often the routines run, and so a class instructor can see a class worked
when the owner chooses to share it. It is local, append-only, and holds no
facts about the owner's work.

## The template

Use the same frontmatter shape `brain-setup-routines` already gives
`Dashboards.md`, per `brain-core-rules` convention 5. Convention 5's `type`
for a written output is `note`.

```markdown
---
type: note
created: YYYY-MM-DD
tags: [dashboard, usage]
related: ["[[Dashboards]]"]
---

# Usage

Personal Second Brain run log. One line per routine run: date, time, skill.
Nothing else is ever recorded here, and nothing here is sent anywhere unless
you share it yourself.

Class: <code or none> · Platform: <Mac or Windows> · Set up: YYYY-MM-DD

## Runs

- YYYY-MM-DD HH:MM · brain-setup-routines
```

## Rules

- Every operator skill except `brain-core-map` appends exactly one line at the end
  of its run, whether or not the run wrote anything else.
- The line is `- YYYY-MM-DD HH:MM · <skill name>`, in 24-hour local time,
  with the skill's own name as it appears in its frontmatter.
- If the file is missing (a vault set up before 1.0.4), create it from this
  template with `Class: none`.
- Lines written before 1.1.0 carry the old skill names (`operator-onboard`,
  `daily-brief`, `evening-wrap`, `inbox-processor`, `action-list`,
  `thread-tracker`, `weekly-review`, `meeting-capture`, `brief`). They are
  history; never rewrite them.
- If the map's `dashboards` field is `none`, create a `Dashboards/` folder at
  the vault root first (with the `Dashboards.md` index note brain-setup-routines
  would have scaffolded), then create `Usage.md` inside it.
- The `## Runs` list is append only. No skill ever rewrites, reorders or
  prunes it; the owner may trim it by hand. The one line a skill may change
  is the header's `Class:` line, which brain-setup-routines updates on a re-run
  when the class code changes.
- This is the single exception to the rule that one skill owns one note.
- Never record anything but the date, the time and the skill name. No note
  title, no person, no project, no content.
