# Context interview

Context is what turns a generic brief into one that knows what matters this
quarter. Every answer is written in the owner's words. Never upgrade a short
answer into a longer one, never add goals the owner did not name, and leave a
skipped question out entirely.

## About you (three questions, into CLAUDE.md `## About Me`)

1. "In a sentence or two, what do you do and what are you trying to get done
   this year?"
2. "How do you like information handed to you: short and blunt, or with the
   reasoning?"
3. "Anything Claude should always know when working for you? A rule, a pet
   peeve, a phrase you never use."

Answers 2 and 3 may go in `## Writing Style` instead when they are about how
notes and drafts are written. Ask which, if it is unclear.

```markdown
## About Me

- Role: <answer 1>
- How I like information: <answer 2>
- Always know: <answer 3>
```

## Each domain (five questions, into the hub's `## Context`)

Ask one domain at a time, one question at a time.

1. **What it is**: "In a sentence, what is <Domain> and what is your part in
   it?"
2. **What matters now**: "What are the one to three things that matter most
   in <Domain> over the next 90 days?" (Owners who run EOS can name their
   Rocks here; take them as given.)
3. **How you know it's going well**: "What one or two numbers or signs tell
   you <Domain> is healthy?"
4. **Who's involved**: "Who are the few people you deal with most in
   <Domain>?" (Feeds the key people step.)
5. **What's stuck**: "Anything stuck or worrying you there right now?"

```markdown
## Context

_Last updated YYYY-MM-DD. Edit freely; the routines read this section._

- **What it is:** <1>
- **What matters now:**
  - <2a>
  - <2b>
- **Healthy looks like:** <3>
- **Key people:** [[Person A]], [[Person B]]
- **Stuck right now:** <5>
```

The morning brief, weekly review and domain dashboards read this section to
decide what to surface first. Remind the owner once that keeping "What
matters now" current each quarter is the single highest value edit they can
make.

## Key people (up to ten)

For each person named in question 4, check for an existing person note by
name anywhere outside quiet zones. If one exists, add the domain link to its
`related` list and stop. If not, create one in the domain folder (a `People/`
sub-folder once there are three or more):

```markdown
---
type: person
tags: []
created: YYYY-MM-DD
status: active
related: ["[[<Domain>]]"]
---

# <Name>

- Role: <as the owner said it>
- Relationship: <as the owner said it>
```

Record only what the owner says about the person's working relationship.
Never record health, family or other private details about someone else.

## Drafting from a backfill

When the owner asks to draft context from their tools, read the backfilled
meeting notes for that domain and draft each answer with the note it came
from, for example "What matters now: renewal with Northwind (from 3
meetings, most recent Oct 21)". Present the draft; write only what the owner
confirms or edits.
