# Personal Second Brain

Build your own second brain and put it to work, with Claude. One plugin, with
22 skills and 5 agents: setting up and organizing the brain, running it day to
day, and sharing redacted slices of it with people you name.

Start with the guide. Say **"What can you do?"** and it tells you in plain words
what fits and what to do next. Give it a name when you set up, like Sage or
Penny. A guide with a name gets used more.

Your brain is a folder of plain text notes on your own computer, and you own
it. It works best in Cowork or Claude Code, where Claude can read and write
that folder. When you connect a company Second Brain, such as the ones Augusto
builds, the brief (brain-ask-topic) can read it alongside your own notes.

## Skills

Every skill is named `brain-<function>-<thing>`, so any skill list groups by function. The phrases you say do not depend on the names.

### Guide

The front door. Ask it anything.

| Skill | What it does |
|---|---|
| `brain-guide` | The owner's personal assistant for the brain. Answers "what can you do?" and "what should I do next?" in plain words, runs the right skill or helper when the owner asks for something, and suggests the next routine. Introduces itself by the name the owner gave it, and encourages a name if there is none. Writes nothing itself except that name. |

### Set up

Start a brain, convert existing notes, and switch on the routines.

| Skill | What it does |
|---|---|
| `brain-setup-new` | Stand up a brand-new vault from nothing: a four-question interview, the PARA skeleton, a seeded CLAUDE.md, starter templates, and a minimal brain.yml. Greenfield only; never touches walls or sharing config. |
| `brain-setup-convert` | Convert an existing vault of markdown notes to the conventions, in place: safety snapshot, survey, a full move plan the owner confirms, then the restructure. Never deletes, never renames. |
| `brain-setup-routines` | Sets up the operator on a second brain for the first time: a short plain-language interview that writes the owner's operator settings and scaffolds a Dashboards folder, asks for a class code when the tools came through a class, and ends with a one-line setup receipt. |
| `brain-setup-activate` | Puts a built or converted brain to work, in five stages the owner can pause between: one Area per business plus Personal, the context Claude needs about the owner and each domain, tools connected by choice, the scheduled capture, organize and review rhythm, and the first dashboards, with an Obsidian walkthrough. |

### Routine

The daily and weekly rhythm.

| Skill | What it does |
|---|---|
| `brain-routine-morning` | Starts the day: creates or refreshes today's daily note with priorities, decisions due, stale projects, and aging follow-ups drawn from the brain. |
| `brain-routine-evening` | Closes the day: drafts today's decisions, follow-ups, quick captures, and a reflection prompt into the daily note so the owner edits instead of starting from blank. |
| `brain-routine-weekly` | Runs the weekly review: synthesizes the week's daily notes, meetings, decisions, and open loops into one dated review note with headlines, wins, losses, decisions, capture gaps, and a setup for next week. |

### Capture

Get things into the brain.

| Skill | What it does |
|---|---|
| `brain-capture-inbox` | Triages the capture inbox: reads each item, proposes a destination with reasoning, adds frontmatter and links, and files it once the owner agrees. |
| `brain-capture-meeting` | Turns a pasted meeting transcript, summary, or rough notes into a proper meeting note filed with the right project: attendees, summary, decisions, and action items, linked into the brain. |
| `brain-capture-sources` | Pulls new material from the tools the owner connected: recorded meetings filed with the right domain, labeled email, saved Slack and followed CRM records as inbox notes, each linked to its source and never captured twice. Read only in every tool; built to run on a schedule. |

### Track

Keep what you owe, and what others owe you, in view.

| Skill | What it does |
|---|---|
| `brain-track-actions` | Maintains the owner's single ranked to-do list: a standalone check-off-able note with Today, This Week, and On the Radar tiers plus a Waiting On list of things owed by others. |
| `brain-track-threads` | Maintains the aging ledger of every open loop in the brain: promises made, follow-ups owed, and decisions pending, each with its source and age. |
| `brain-track-dashboards` | Builds and refreshes plain markdown dashboards: Home, one per domain, Inbox Health, and Rhythm (what ran, what was missed). Rewrites only its own marked sections. |

### Ask

Get answers out of the brain.

| Skill | What it does |
|---|---|
| `brain-ask-topic` | Answers "what's happening with X" and preps meetings from your own brain and, when you connect one, your company's Second Brain, in one reply: recent meetings, decisions and open items with links to every source, what neither brain knows, and next moves with an owner so "do it" or "hand it to [name]" works. Never sends anything. |

### Advise

Build an advisory board from the experts whose thinking you trust.

| Skill | What it does |
|---|---|
| `brain-advisor-build` | Builds an advisor from a real person's public work: a root note, corpus notes with verified quotes and a fidelity rating, a doctrine and decision lenses, then seats it on the advisory board of the area it serves. Never invents a quote. |
| `brain-advisor-ask` | Asks one advisor for counsel, writes its dated memo for the area it serves, or refreshes it with the person's new material. Cites its sources and labels its own inferences. Never sends anything. |
| `brain-advisor-board` | Convenes two to four advisors on one issue, or puts two into a debate, then lays out where they agree, the real trade-offs and a chair's recommendation. |

### Share

Publish a safe slice to someone, and receive theirs.

| Skill | What it does |
|---|---|
| `brain-share-publish` | Author a redacted, live projection of your brain for one person or a topic group, and carry it through to a verified scheduled run. |
| `brain-share-receive` | Ingest a projection someone shares with you: one folder per sender under Resources, a read-only convention with a one-line housekeeping exclusion, and "what's new since I last looked" from the share's manifest. |

### Core

What the other skills stand on: the rules of a well-formed brain, and the map every routine reads first.

| Skill | What it does |
|---|---|
| `brain-core-rules` | The structural conventions of a well-formed brain: PARA folders, folder-per-project, frontmatter, naming and linking discipline. |
| `brain-core-map` | Discovers the structure of a second brain vault before doing any work in it: where the inbox, projects, areas, resources, archive, daily notes, dashboards, and templates live, and what the owner's operator settings say. |

## Agents

Five agents run the work that belongs on a schedule or in parallel. Each one wraps skills above, writes only inside your vault, and never sends, posts or replies for you.

| Agent | What it does |
|---|---|
| `brain-capturer` | Runs `brain-capture-sources` on a schedule. Brings new meetings, labeled email, saved Slack messages and followed CRM records into the brain, read only, never twice. |
| `brain-thread-keeper` | Runs `brain-track-threads` then `brain-track-actions` daily. Ages open loops, escalates at 14 days, lapses at 21, and re-ranks the to-do list. Never checks off a task for you. |
| `brain-gardener` | Weekly sweep for stale projects, orphan stubs, old snapshots and broken links. Writes one plan table and waits for your yes before moving anything. |
| `brain-advisor` | Runs one seat from your advisory bench, so `brain-advisor-board` can run two to four seats side by side. |
| `brain-pulse` | Refreshes the Recent Activity and Health sections of a person, company or project note, with sources. |

## Usage log

Every routine appends one line (date, time, skill) to `Dashboards/Usage.md` in the owner's own vault. Nothing is sent anywhere; the owner can share the note, for example with a class instructor, by choice. The setup receipt at the end of onboarding carries the class code, the date and the platform.

If your company has a portal for tracking progress and you have added it in Claude as a connector, finishing a routine marks the matching task done there. It sends only the routine's name and the time, never anything from your brain, and nothing changes without it.

## After setup: put it to work

Converting or building a vault is only the first hour. `brain-setup-activate`
is the guided first week that follows, and both `brain-setup-convert` and
`brain-setup-new` offer it when they finish. It walks five stages, tracked in
`Dashboards/Getting Started.md` so the owner can stop and resume:

1. **Domains.** One Area per business or job, plus Personal, with existing
   Areas folded in as sub-areas and every Project linked to its domain.
2. **Context.** Short answers about the owner (into `CLAUDE.md`) and about
   each domain (a Context section in its hub: what matters now, how they know
   it is healthy, who is involved, what is stuck), plus notes for key people.
3. **Sources (optional).** Meetings, calendar, email, Slack and CRM, each
   connected only on a yes and only within a named scope, with a 30 day
   backfill.
4. **Rhythm.** Scheduled tasks for capture, organize and review, starting
   with three core tasks and adding more after the first week.
5. **Dashboards and Obsidian.** Home and one dashboard per domain, plus an
   Obsidian walkthrough: open the folder as a vault, five settings, pin Home.

## Schedules

Every routine runs when asked; none has a scheduler of its own.
`brain-setup-activate` creates scheduled tasks for the owner when the session
offers scheduling tools, and otherwise gives the exact sentences to paste into
Claude Desktop (sidebar: **Scheduled**) in the brain folder. The starter set:

| Task | When | Runs |
|---|---|---|
| Capture | weekdays, early | `brain-capture-sources` (only with a connected source) |
| Morning brief | weekdays, start of day | `brain-routine-morning`, then `brain-track-dashboards` |
| Weekly review | Friday or Sunday | `brain-routine-weekly`, then `brain-track-dashboards` |
| Inbox review (week 2) | weekdays, midday | `brain-capture-inbox`, drafting only |
| Evening wrap (week 2) | weekdays, end of day | `brain-routine-evening` |
| Lists (week 2) | weekdays, after the brief | `brain-track-threads`, then `brain-track-actions` |

A task that touches the vault runs only while that computer is awake and the
app is open. Claude Code users schedule the same phrases as local
**Routines** in the Code tab. Dispatch, on the desktop or from the Claude
mobile app, runs the routines in the background inside a Cowork project that
holds the brain folder. Nothing scheduled ever sends anything on the owner's
behalf.

## Sharing

`brain-share-publish` publishes from Claude Desktop and Cowork local sessions through a
plugin-declared local MCP server (`brain-share`) over the same engine, walls and
fail-closed guard the terminal path uses. Shares refresh best-effort while the
app is open. The launchd path remains for unattended refresh from a terminal on
a Mac. Windows has no unattended path: there, shares refresh only while Claude
Desktop is open.

**Windows, macOS and Linux.** The sharing engine runs on Node, not Python. The
server is declared with the bare command `node`, which a plugin manifest can do
on every platform: Claude Desktop runs it on the Node it carries inside it, and
a Claude Code user has Node already. The engine is one committed file
(`skills/brain-share-publish/scripts/dist/brain-share.mjs`), so there is no
`npm install` and nothing to set up first. Its commands (`publish-brain`,
`check-engine`, `install-engine`, `verify-parity`) are subcommands of that file
and run from any terminal, PowerShell included. CI runs the engine's tests, the
bundled server over stdio, and an install-and-check on Windows, macOS and Linux. The
engine's source, tests and build files stay in the source repository; only the
bundle ships with the plugin.

## Scope

Vault-first. Every skill works from the vault alone. Connector packs
(calendar, email, meetings, Slack, CRM) are opt-in, tool by tool, through
`brain-setup-activate`, and only `brain-capture-sources` and the morning
brief's calendar line read from them, read only. Nothing here sends anything
anywhere unless the owner sets up sharing; drafts land in the owner's vault.

One optional exception: if the owner has added a company training portal as a
connector, and it offers a `personal-second-brain__record_signal` tool, nine
routines report that they finished. They send only the skill's name and the
time, never anything from the brain. Without that connector, nothing is sent.

## Want help activating it?

If you want a hand setting this up for yourself, or putting AI to work across your company, [start here](https://augusto.digital/start).

## License and credits

MIT License; see LICENSE. The Augusto name and logo are trademarks of Augusto
Digital LLC and are not covered by the license.

Created by [Brian Anderson](https://www.linkedin.com/in/brian-s-anderson), CEO of [Augusto Digital](https://augusto.digital).
Built and maintained by Augusto Digital.
