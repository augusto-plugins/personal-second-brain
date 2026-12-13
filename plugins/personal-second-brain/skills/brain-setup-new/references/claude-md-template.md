<!-- Template for the CLAUDE.md brain-setup-new seeds into a new vault.
     Blanks marked {{LIKE_THIS}} are filled ONLY from the owner's interview
     answers. Everything else is a direct instantiation of brain-core-rules
     and ships verbatim. Sections the template marks as owner-filled stay
     blank at bootstrap. -->

# CLAUDE.md: {{BRAIN_NAME}}

This file defines how Claude should operate inside this vault.

## Structure

| Folder | Purpose |
|---|---|
| `00 - Inbox` | Capture with no friction. Processed on a cadence, never a permanent home. |
| `10 - Areas` | Ongoing responsibilities with no end date. Every area is a folder, with a hub note of the same name. |
| `20 - Projects` | Work with a goal and a finish line. Every project is a folder, not a file. |
| `30 - Resources` | Reference material by topic. |
| `40 - Archive` | Completed and inactive. |
| `90 - Templates` | Reusable note structures. |
{{DAILY_NOTES_ROW}}

## Conventions

**Frontmatter.** Every note carries:

```yaml
---
type: note | project | area | resource | meeting | daily | person | company
tags: []
created: YYYY-MM-DD
status: active | complete | archived
related: ["[[linked note]]"]
---
```

**Linking.** Prefer `[[wikilinks]]` for internal references. Wikilinks
resolve by note name regardless of folder, so move notes freely and rename
them only deliberately: renaming breaks every link to a note, moving breaks
none.

**One canonical note per entity.** Each person, company, or other entity
gets exactly one note that owns the bare `[[Entity]]` link.

**Folders answer "what kind of thing is this"; tags answer "what does this
touch" across folders.** Do not encode the same fact both ways.

**Index notes.** Any folder that accumulates notes gets an `_index.md`
listing its contents.

## Current Areas

{{AREAS_LIST}}

## Current Projects

{{PROJECTS_LIST}}

## Writing Style

_(Yours to fill in: how you want notes and drafts written, tone, formality,
pet peeves. Claude follows what you put here.)_

## How to Help

1. **Capture**: when the destination is unclear, drop it in `00 - Inbox`.
2. **File**: suggest the right folder and frontmatter for any new note.
3. **Link**: proactively suggest `[[wikilinks]]` to related notes.
4. **Synthesize**: help turn scattered notes into clear thinking.
5. **Template**: when a note type recurs, add a reusable structure to
   `90 - Templates`.

<!-- Blank-filling rules for brain-setup-new:
  {{BRAIN_NAME}}      = interview Q1, verbatim.
  {{DAILY_NOTES_ROW}} = if Q4 was yes:
                        "| `Daily Notes` | One page per day, named `YYYY-MM-DD.md`. |"
                        if no: remove the line entirely (no blank row).
  {{AREAS_LIST}}      = one "- [[<Area>]]: <owner's one-line description>" per
                        Area from Q2 (omit the colon and description when the
                        owner gave only a name). Never more than the owner
                        named.
  {{PROJECTS_LIST}}   = one "- [[<Project>]]: <owner's one-line description>"
                        per Project from Q3 (omit the colon and description
                        when the owner gave only a name), or the single line
                        "_None yet. Projects get added when they start._"
                        if Q3 was zero.
-->
