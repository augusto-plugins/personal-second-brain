---
name: brain-advisor-board
description: "Convene several advisors from the owner's advisory bench on one issue, or put two into a structured debate, then lay out where they agree, the real trade-offs and a chair's recommendation. Use when the user says \"convene my board on [issue]\", \"what would my advisors say about [decision]\", \"get [advisor] and [advisor] to weigh in\" or \"debate [advisor] vs [advisor] on [issue]\". Each seat works the issue through its own doctrine with cited positions; the chair never invents a seat's view. Saves a session note to the area's advisory board only when asked. Does not handle: one advisor alone (use brain-advisor-ask) or building or seating an advisor (use brain-advisor-build)."
---

# Board and debate

## 1. Purpose

Advisors disagree by design, and a big decision is best tested against that
disagreement. A board session puts two to four seats on one issue and names the
friction. A debate makes two seats argue it out, steelman each other and
concede what they must.

The owner is a business user in Claude Desktop or Cowork. Never make them hear
the words git, shell, repository, PARA, YAML, frontmatter or MCP.

## 2. Setup

Call `brain-core-map`, read the bench at
`<resources_root>/Advisors/Advisors.md`, and pick the seats. Use the ones the
owner names. Otherwise pick the 2 to 4 seats whose domains the issue touches
(for a debate, the two whose doctrines most plausibly collide) and say who and
why. Fewer, more relevant seats beat everyone.

Run each seat the way `brain-advisor-ask` runs a question: its root note,
doctrine, lenses and the board's notes. Where Claude can run helpers side by
side, give each seat its own helper; otherwise work them one at a time, and
finish each seat's counsel before reading the next, so no seat drifts toward
another. No seat writes any files.

## 3. A board session

Brief each seat with the issue and: take a clear position, because the value
is in real disagreement. Then present:

- **The issue:** one sentence.
- **The board:** each seat and why, one line each.
- **Each seat's counsel:** position first, the principle behind it with its
  citation, the concrete move; register labels kept.
- **Where they agree.**
- **The friction:** the real disagreements as named trade-offs. Never smooth
  this over. If they agreed suspiciously, say what perspective the bench lacks.
- **Chair's synthesis:** labeled as the chair's, which counsel to weight and
  why, and the one thing to do this week.

## 4. A debate

1. **Openings.** Each seat gives the strongest position its doctrine honestly
   supports.
2. **Rebuttals.** Each seat gets the other's opening, steelmans it in two or
   three sentences, then rebuts it, conceding what its doctrine concedes.
3. **Verdict:** the issue, why these two collide, the openings, the rebuttals
   with concessions marked, what survived, the real trade-off (what each path
   buys, what it costs, what evidence would settle it), and the chair's call.

## 5. Saving

Only when the owner asks, write the session to the concerned area's
`Advisory/Sessions/` as `Board - YYYY-MM-DD - <slug>.md` or
`Debate - YYYY-MM-DD - <slug>.md`, from `references/session.md`, and add it to
the Sessions line at the bottom of that board.

## 6. Rules

- Never invent or embellish a seat's position. If a seat's counsel is thin, say so.
- Each seat's rules travel with it: cited positions, labeled inference, no
  invented quotes.
- Never send anything.
