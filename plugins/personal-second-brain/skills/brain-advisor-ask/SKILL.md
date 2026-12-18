---
name: brain-advisor-ask
description: "Ask one advisor on the owner's advisory bench for counsel, write its dated memo for the area it serves, or refresh it with the person's new material. Use when the user says \"ask [advisor] about [question]\", \"what would [advisor] say about this\", \"memo from [advisor]\", \"run my [advisor] memo\" or \"refresh [advisor]\", or when a routine runs an advisor's memo on its schedule. Reads the seat's doctrine, decision lenses and corpus, grounds in the board's notes, and answers with cited positions, labeled inferences and a concrete move. Read only except its own memos, its row on the board and new corpus notes; never sends anything. Does not handle: building a new advisor (use brain-advisor-build), several advisors at once or a debate (use brain-advisor-board), or briefs that are not through an advisor (use brain-ask-topic)."
---

# Ask an advisor

## 1. Purpose

Each advisor on the bench gives counsel through one person's published
thinking, applied to what is actually happening in the owner's brain. This
skill runs one seat: an answer in the conversation, a dated memo in the area it
serves, or a refresh of its sources.

The owner is a business user in Claude Desktop or Cowork. Never make them hear
the words git, shell, repository, PARA, YAML, frontmatter or MCP.

## 2. Find the seat

1. Call `brain-core-map` and work from its roots.
2. Read the bench at `<resources_root>/Advisors/Advisors.md` and find the seat.
   If it is not there, list the bench and offer `brain-advisor-build`.
3. In `<resources_root>/Advisors/<Person>/`, read the root note in full,
   including its attribution traps, and the doctrine in full. Read the decision
   lenses, and the corpus notes the question needs. If there is no doctrine yet,
   say so and offer `brain-advisor-build`.
4. Read the board for the area the seat serves (`Advisory/Advisory.md` in that
   area or project), the notes it lists, and the seat's own recent memos.
   Counsel that ignores the owner's actual notes is a failure.

## 3. Three ways to run

**A question.** Answer in the conversation: the direct answer first, then the
principles behind it with links to corpus notes, then the specific move. When
the question is a decision, apply the matching lens by number. Write nothing
unless the owner asks to save it.

**A memo.** Read the last memo and what it recommended. Find what changed in
the board's notes since then. Apply the doctrine and lenses, and write
`Advisory/<Seat>/<Seat> Memo - YYYY-MM-DD.md` in the area from
`references/memo.md`: headline, what changed, the lens, 3 to 5 concrete
recommendations with follow-through on last time, and a corpus watch. One memo
per seat per day: update today's in place. Then update only this seat's row on
the board with the latest memo and a one-line headline.

**A refresh.** Search for the person's material newer than the newest corpus
note. Add new corpus notes for anything substantial, rated for fidelity and
indexed in the root note. List proposed changes to the doctrine or lenses, each
with its source, and wait for the owner's approval before making them.

## 4. Rules

- Three registers, always labeled: "<Person> has said" with a link to the
  corpus note, "applying the framework, I infer", and "my read of your
  situation" with a link to the note it rests on.
- Quote only what a corpus note marks as verified. Never invent a quote or a
  position. Say when a point rests on secondary sources, and respect the
  attribution traps.
- No fan accounts: say where the person's context does not fit the owner's,
  and where the doctrine cuts against something working well.
- Read only everywhere else. Never edit dashboards, plans or other notes, never
  touch another seat's files, and never send anything.
