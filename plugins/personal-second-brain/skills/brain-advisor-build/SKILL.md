---
name: brain-advisor-build
description: "Build an advisor from a real person's public thinking and seat it on an advisory board in the owner's brain. Use when the user says \"build an advisor\", \"add [person] to my advisory board\", \"make an advisor from [author]'s books\", \"set up an advisory board for [area]\" or \"what should my board read\". Researches the person, writes a root note, one corpus note per major source with verified quotes and a fidelity rating, a doctrine by theme and numbered decision lenses, registers the seat on the bench, and creates or updates the board in the area it serves. Never invents a quote or speaks as the person. Does not handle: asking an advisor or writing its memo (use brain-advisor-ask), convening a board session or a debate (use brain-advisor-board), or general research outside an advisor seat (use brain-ask-topic)."
---

# Build an advisor

## 1. Purpose

An advisor is an expert built from one person's public work, kept in the
brain's resources, and applied to the owner's real situation through a board
in the area it serves. It is not an impersonation: it has studied the person's
thinking and gives counsel through it. An advisor is only as good as its
sources, so this skill takes the time to fetch real material and check quotes.
A thin, honest advisor beats a full, invented one.

The owner is a business user in Claude Desktop or Cowork. Never make them hear
the words git, shell, repository, PARA, YAML, frontmatter or MCP.

## 2. Where things live

Call `brain-core-map` first and work from its `resources_root`, `areas_root`
and `projects_root`. If the map reports this isn't a brain yet, stop and route
the owner the way `brain-core-map` does.

- The bench: `<resources_root>/Advisors/Advisors.md`, from
  `references/advisors-index.md` if it does not exist yet.
- One folder per advisor: `<resources_root>/Advisors/<Person>/`.
- One board per area or project: `<areas_root>/<Area>/Advisory/Advisory.md`
  (or under `projects_root`), from `references/advisory-board.md`, with a
  `Sessions/` folder and one folder per seat for its memos.

Advisors live in resources because they are reused across every area. Boards
and memos live in the area they serve, never in resources.

## 3. Process

1. **Agree the seat.** Confirm in one message: the person (or a pair who wrote
   jointly), the area it serves, the decisions it should help with in the
   owner's words, and a short seat name. Read the bench first; if a seat
   already covers the domain, say so and suggest using or extending it.
2. **Gather the corpus.** Search for the person's major works: books, long
   essays, talks, interviews, podcasts. Fetch what can be read directly. Use the
   owner's own copies of books where they have them. Distill; never paste whole
   copyrighted works into the brain.
3. **Write corpus notes,** one per major source, named
   `<LastName> - <Topic>.md`, from `references/corpus-note.md`. Rate fidelity
   honestly: `primary` when the person's own words were fetched and quotes
   checked word for word, `secondary` when the note rests on summaries or quote
   sites, `mixed` when it has both. Only quotes checked against a fetched source
   go under Verified quotes.
4. **Write the root note,** `<Person>.md`, from `references/root-note.md`: who
   they are, why this seat exists, the corpus index with fidelity, a watch queue
   of material not yet distilled, and attribution traps (famous lines wrongly
   credited to them, ideas that belong to a co-author).
5. **Write the doctrine,** `<LastName> Doctrine.md`, from
   `references/doctrine.md`: 6 to 10 themes, each ending with what it means for
   the area the seat serves, then the standing tensions where the doctrine fits
   poorly or collides with another seat.
6. **Write the decision lenses,** `<LastName> Decision Lenses.md`, from
   `references/decision-lenses.md`: 5 to 8 numbered lenses, each a real decision
   the owner faces, the principle behind it, and 3 to 5 practical tests.
7. **Register the seat.** Add its row to the bench. Create or update the area's
   board: list the shared notes the board reads (dashboards, plans, recent
   meeting notes; prefer notes that are kept current), add the seat's row, and
   create its memo folder. Note seats whose doctrines will disagree on this
   area's decisions; that friction is useful.
8. **Hand it over.** Show the owner the doctrine themes and lens titles, and say
   which parts rest on secondary sources. Offer a first memo through
   `brain-advisor-ask`, and a weekly schedule through `brain-setup-routines`.

## 4. Rules

- No quote without a fetched source. No invented positions.
- Fidelity on every corpus note.
- After this first build, corpus notes and the doctrine change only with the
  owner's approval.
- Write only inside the advisor's folder, the bench and the board.
