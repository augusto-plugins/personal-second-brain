---
name: brain-share-publish
description: >
  Author, change, or audit a redacted live projection of a second brain for a
  specific person or a topic group. Use when the user says "share my brain with",
  "share this playbook with", "give X access to my notes", "set up a shared folder
  for", "audit what X can see", or asks to change what a recipient receives. Compose
  the share from bundles, packs, and trust tiers, then carry it through to a verified
  scheduled run. Does not handle: querying Augusto's shared Second Brain over MCP
  (use the augusto-2nd-brain plugin), structuring a vault (use brain-core-rules),
  standing up a brand-new vault from nothing (use brain-setup-new), or granting
  access in Google Drive, which only a human can do.
---

# Brain Share

## Purpose

Publish a redacted, live slice of a brain into a folder shared with named people.
The brain stays the source of truth; the projection is one-way and rebuilt on a
schedule. A fail-closed guard re-scans every build and aborts before anything
reaches the shared folder.

## When to use / when not to use

**Use this skill when:**
- Setting up a new share for a person or a topic group
- Changing what an existing recipient receives
- Auditing what someone can currently see

**Do NOT use this skill when:**
- Querying Augusto's shared Second Brain. That is the `augusto-2nd-brain` plugin.
- Deciding where a note belongs. That is `brain-core-rules`.
- Standing up a brand-new vault from nothing. That is `brain-setup-new`.
- Granting Drive access. You cannot see or change Drive permissions; a human must.
- Ingesting a projection someone shares with you. That is `brain-share-receive`.
- Converting an existing vault of notes into this structure. That is `brain-setup-convert`.

## Hard rules

- **No engine, no publish. Never publish by hand.** Every path to a shared
  folder runs through the engine: either the
  `publish-brain` command or the plugin's brain-share MCP server, which calls
  the same publish function. The walls (brain_walls.py) and the fail-closed
  guard exist only inside the engine.
  When neither the MCP server nor `publish-brain` is available in the
  session (a remote Cowork session, or a machine where the plugin is not
  installed), nothing is written into a shared folder. No exceptions:
  - Not a "manually redacted snapshot" or "one-time export" you redacted
    yourself. Hand-redaction is judgment, not a guard; one live share
    carried candid per-person assessments past every review for weeks.
  - Not because the shared folder is connected and writable. Writability
    is not authorization to bypass the engine.
  - Not because the recipient needs it today. A deadline changes the
    message to the owner, never the mechanism.
  What a session without the engine may still do: run the interview,
  compose the share, write the config, then hand the owner the exact
  terminal commands that finish the job — saying plainly that the share
  is not live and nothing has been published.
- **Walls are code, not config.** They live in the engine's heuristics and in the
  brain's own `brain_walls.py`. Never add a walled path to a recipient config to
  work around a wall. If a recipient genuinely needs walled content, that is a
  conversation with the brain's owner, not a config edit.
- **Never trust the guard's pass alone.** Always grep the published output
  independently, then read it.
- **A publish includes text files only, and never follows a link.** Any file
  or folder in the vault that is a symbolic link (or a Windows junction) is left
  out, whatever the globs say, and so is any file that is not text (a PDF, an
  image, a spreadsheet, a file that is not valid UTF-8). A dry run and a publish
  list them under "Skipped: links" and "Skipped: not text" with their paths.
  Read those lists to the owner: a note they expected in the share may be a link
  or a non-text file. If the recipient needs one, the owner copies the text into
  a real note; do not work around the skip.
- **Never claim a share is live** until a scheduled run has exited 0 in its log.
- **You cannot verify Drive permissions.** Always hand that step to the owner,
  naming exactly who the folder must be shared with.
- A topic config must never declare `packs`. The audience union is the only source.
- **The shipped heuristics only catch their exact segment names.** They match
  whole path components, not prefixes, so plurals and compounds slip past them
  — "Taxes", "Medical Records", and "Payroll" are not caught by "Tax",
  "Medical", and "Salary"/"Compensation". Nearly all of the real protection
  comes from what the brain declares in its own `brain_walls.py`, not from the
  shipped list. Operational consequence: because walls cannot be overridden by
  config, a client project folder that gains a `Legal/`, `Tax/`, or `Personal/`
  subfolder and sits inside a broad bundle (e.g. all of a client's project
  folder) will trip the fail-closed guard the next time that share publishes
  — nothing publishes, and the recipient's existing copy simply stops
  refreshing, until the owner resolves it. Tell the owner to either rename the
  folder to something the walls don't catch, or exclude it from the bundle
  that reaches it; do not work around it by loosening a wall or a guard
  pattern.

## Instructions

First check how this session can publish. Preferred: the plugin's own
brain-share MCP server (tools: status, write_walls, write_share_config,
dry_run, publish, refresh_due), available in Claude Desktop and in Cowork
local sessions because it runs natively on the owner's machine. Call
status first; it names the registered brain, checks each share's output
folder is writable, and proves the fail-closed refusal works. Fallback:
the `publish-brain` command. The commands (`publish-brain`, `check-engine`,
`install-engine`, `verify-parity`) are subcommands of one bundled file, run
with Node: `node <plugin>/skills/brain-share-publish/scripts/dist/brain-share.mjs
publish-brain --help`, or, once `install-engine` has run, from the vendored
copy at `~/.local/share/brain-sharing/engine/current/brain-share.mjs` (see
[references/brain-yml.md](references/brain-yml.md)). When using the CLI path,
run `check-engine` before touching a share, since a vendored copy can be
stale in ways the plugin-served engine structurally cannot.

If neither is available, say so up front. In a remote Cowork session
(web or mobile) the reason is physics: the vault and the server live on
the owner's computer, so tell the owner to open Cowork locally on that
computer and finish there.

In Claude Desktop or a local Cowork session, the plugin is installed
but its server did not start. There is nothing to install for it, on
Windows, a Mac or Linux: the server runs on Node, which Claude Desktop
carries inside it. Ask the owner to do these, in order, and call status
again after each:

- Quit Claude completely (on Windows, from the system tray as well) and
  reopen it.
- Open the plugin list and make sure Personal Second Brain is installed and
  switched on.
- Update Claude Desktop to the latest version.

In Claude Code the server runs on the Node the owner already has; if it
does not start, `node --version` in a terminal should print 18 or later.
If the tools still do not appear, or the owner would rather fix it later,
steps 1-3 still produce a real config, and the owner publishes once the
server starts; say plainly that nothing has been published yet. Do not
discover any of this at step 4.

If this brain has never been set up for sharing, do
[references/setup-a-brain.md](references/setup-a-brain.md) first. Otherwise start at
step 1.

### Publishing through the MCP server (Desktop and Cowork local sessions)

The interview and composition steps below are unchanged; only the
mechanics differ from the CLI flow:

- Setup: installing the plugin installed the engine. Run the walls
  interview, then write brain_walls.py with the write_walls tool (it only
  ever adds walls; loosening one is a hand edit someone technical reviews).
  Write _library.yml and each share config with write_share_config, which
  refuses a topic config that declares packs and refuses to overwrite an
  existing config unless amending.
- Approval gate, now mechanical: dry_run returns a preview_token bound to
  the resolved file set and redaction plan. publish refuses without it and
  refuses when the scope changed since that dry run. Show the owner the
  dry run report and get their explicit yes before calling publish.
- Verification is unchanged in spirit: after publish, independently grep
  the output folder for every forbidden pattern, then read the projection
  as a document, exactly as steps 7 of the CLI flow describes.
- Freshness: shares refresh automatically while Desktop is open, on the
  cadence in the share config (refresh_every, default daily), only for
  shares an owner has approved at least once. There is no launchd job to
  create on this path, and step 8's scheduled-run proof is replaced by
  status showing last_publish_at advancing. For unattended refresh while
  Desktop is closed, the CLI + launchd path below still applies on a Mac.
  Windows has no unattended path: tell a Windows owner plainly that their
  shares refresh while Claude Desktop is open, so a share is only as fresh as
  the last time Claude ran.
- status also reports scope_changed_since_approval per share; when true,
  re-run dry_run and show the owner what changed before the next publish.

1. **Interview.** For a person: who, which trust tier (see
   [references/trust-tiers.md](references/trust-tiers.md)), and what jobs the slice
   serves. For a topic: which topic, and exactly who is in the audience. Jobs drive
   the bundles. Do not infer an audience from an org chart: an audience decides both
   who receives the folder and, through the union rule, how much everyone sees.
2. **Compose.** Start from the tier's defaults. Name bundles and packs explicitly
   for a recipient config, even when the packs match the tier default, so the config
   is self-documenting rather than relying on an implicit fallback. For a topic,
   write bundles and the audience and no packs. For an internal recipient, set
   `self_redact` to their own note.
3. **Write** `<brain>/.claude/shared-brain/<name>.yml`.
4. **Dry-run.** `publish-brain --dry-run --config <name>.yml` (as `node <engine>/brain-share.mjs publish-brain ...`, above). Report the total, the
   per-bundle counts, and which files are redacted. A zero-file bundle is a hard
   stop: it means a glob went stale, usually because a folder moved. Also report
   anything listed under "Skipped: links" or "Skipped: not text": those files
   will not be in the share.
5. **Approval gate.** Show the owner the projection and the redaction summary. Wait
   for an explicit yes. Do not publish before it.
6. **Publish.** `publish-brain --config <name>.yml`, the same way.
7. **Verify twice, mechanically then editorially.**
   First, an independent grep of the output folder for every forbidden pattern and
   path fragment in the composed guard. It must be zero.
   Then **read the projection as a document.** Open the recipient's own note if they
   have one, plus a handful of notes about other people, and read the body prose. Ask
   what a colleague would learn about a colleague from this folder. This step exists
   because a grep only finds what someone already thought to forbid: one live share
   spent weeks carrying candid per-person assessments and billable and margin figures
   inside a section nobody had thought to strip, including the recipient's own
   performance read, while every automated check passed. Report what you read,
   including anything technically allowed that you would not want that person to see.
8. **Schedule and prove it.** Create a per-share scheduled job with its own label
   (`com.<owner>.brain-share-<name>`), its own log path, and `--config <name>.yml`.
   Check the existing jobs first and never reuse a label that belongs to another
   share, which would hijack that share's schedule. Then force one run, read that
   share's own log, and confirm it exited 0. A dry run passing tells you nothing
   about the scheduled path: one system shipped with a real publish that had never
   once worked and a job that then failed silently every two hours.
   The job runs `node` on the vendored `brain-share.mjs` with the
   `publish-brain` subcommand, and launchd's PATH is short, so write the full
   path to `node` as the first program argument.
   On Windows there is no scheduled job to create: say so, point the owner at
   the Desktop path, where shares refresh while Claude Desktop is open, and go
   on to step 9.
9. **Hand off what you cannot do.** Tell the owner to confirm the shared folder is
   shared with exactly the intended people, and say plainly that this pipeline has no
   visibility into folder permissions.

## Offering recipients a manifest

A share config may set `manifest: true`. The publish then also writes
`brain-connect-manifest.json` and a generated `_index.md` into the shared
folder, which the recipient's `brain-share-receive` skill reads to answer "what
did I receive and what changed". Off by default; turning it on for an
existing share is a config change, so it goes back through the full
activation flow (dry run, approval, publish, leak grep, forced scheduled
run). The schema lives in the brain-share-receive skill's
`references/manifest-schema.md`. Run `check-engine` before opting shares in:
a vendored copy older than the manifest feature will publish without one and
report nothing wrong. On the MCP-server path this staleness cannot occur; the
server runs the engine from inside the plugin.

## Reference files

- [references/trust-tiers.md](references/trust-tiers.md) — the four tiers, the union rule, and self_redact
- [references/brain-yml.md](references/brain-yml.md) — the brain.yml schema, how brain_walls.py is read, and where the engine lives
- [references/setup-a-brain.md](references/setup-a-brain.md) — one-time setup, including the wall interview

## Examples

**Example input:**
> Share my client notes with my assistant Sam.

**Example output:**
An interview establishing Sam's tier and jobs, a `sam.yml` naming bundles and
packs, a dry run showing the file list and redactions, an approval gate, a publish,
an independent leak grep, a read of the projection, a scheduled job proven by its
own log, and an explicit handoff for the owner to confirm the folder is shared with
Sam and nobody else.

## Portal progress signal

When the run ends, if the portal's `personal-second-brain__record_signal` tool
is available in this session, call it once as the `portal-signal.md` reference
in brain-setup-routines describes, with `signal` set to `brain-share-publish`.
Send it only after a real publish finished, never after a dry run or a
refused publish.
Otherwise nothing happens: say nothing about it and carry on.
