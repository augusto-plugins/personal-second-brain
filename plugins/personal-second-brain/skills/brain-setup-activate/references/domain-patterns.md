# Domain patterns

A domain is a top-level Area that holds one whole part of the owner's life.
It is an ordinary Area (`type: area`, a folder with a hub note of the same
name) per `brain-core-rules` convention 3. Sub-areas live inside it in the
same shape. Projects stay in `projects_root` and link to their domain hub
through `related`, so a project can move to the archive without leaving its
domain.

## Why domains

Owners who run more than one thing fill a flat Areas folder with a mix of
"Clients", "Finance", "Health", "Hiring" and cannot tell which business a
note belongs to. Briefs then mix everything together. One domain per part of
life keeps each business's meetings, people and open loops separate, and
gives each its own dashboard.

## Common shapes

**Employee with a side business**

```
10 - Areas/
├── Harbor Lane Foods/  # employer
│   ├── Harbor Lane Foods.md
│   ├── Clients/
│   └── Team/
├── Northside Studio/   # the side business
│   ├── Northside Studio.md
│   ├── Clients/
│   └── Finance/
└── Personal/
    ├── Personal.md
    ├── Family/
    ├── Health/
    └── Home/
```

**Owner of two companies**

One domain per company, plus Personal. Shared functions (a bookkeeper who
serves both) get one person note in the domain where most of the work
happens, linked from the other.

**One job, nothing else**

Two domains: the job and Personal. Do not invent a third.

## Folding existing Areas in

- An existing Area that clearly belongs to one business moves inside that
  domain as a sub-area, whole, never renamed. Its hub note keeps its name, so
  every link still resolves.
- An existing Area that spans domains (for example "Finance" covering two
  businesses and household money) stays top level and the plan says so; the
  owner can split it later with `brain-core-rules`.
- An existing Area named after a domain (a "Work" Area for the only job)
  becomes that domain as is. Do not create a second hub beside it.
- Personal sub-areas the owner may want private (health, family money) are a
  good moment to suggest a quiet zone through `brain-setup-routines`, never to
  read them.

## Hub note shape

```markdown
---
type: area
tags: [domain]
created: YYYY-MM-DD
status: active
related: []
---

# <Domain>

## Context

(written in Stage 2)

## Inside

- [[<Sub-area>]]
- Projects: see the [[<Domain> Dashboard]]
```

The `domain` tag is what `brain-track-dashboards` uses to find domains. A hub
that predates this skill gains the tag when it is confirmed as a domain; its
other frontmatter values stay as they are.
