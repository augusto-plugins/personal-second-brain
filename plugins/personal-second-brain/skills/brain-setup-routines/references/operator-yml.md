# operator.yml schema reference

This file documents the exact shape of `operator.yml`, the operator's own
settings file. It is written for Claude and for anyone authoring or
maintaining an operator skill, not for the vault owner: the owner never sees
this file or its syntax, only the plain-language interview that produces it.

`operator.yml` is written at the vault root. The builder's `brain.yml` lives
separately, in the vault's hidden settings folder (`.claude/brain.yml`), and
stays purely structural, a fact about the vault's shape. `operator.yml` is
the operator's file: it holds the owner's working preferences for how the
daily routines behave. The two files are separate on purpose: `brain.yml`
declares that a vault exists and where its root is; `operator.yml` records
how its owner wants it run. A skill from either plugin can read the other's
file, but `brain-setup-routines` only ever writes `operator.yml`. It never adds
keys to `brain.yml` and never touches it at all.

`brain-core-map` is the one skill that reads `operator.yml` on every other skill's
behalf. It parses the file into `operator_config` and lifts `quiet_zones` out
as its own named field so every downstream skill can steer around those paths
without re-parsing the file itself. Any operator skill that needs a cadence
setting, a focus list, or a pack's availability reads it from
`operator_config`, the same way it reads folder locations from the rest of
the map.

## The exact schema

```yaml
version: 3
principal:
  name: ""            # who this brain works for
  role: ""            # their role, in their own words
guide_name: ""             # optional: the name the owner gave their guide (brain-guide); "" means none chosen
cadence:
  daily_brief: morning     # morning | on-demand
  evening_wrap: on         # on | off
  weekly_review: friday    # friday | sunday | on-demand
quiet_zones: []            # folders the operator never reads, lists, or summarizes
focus:
  areas: []                # area names surfaced first in briefs
  projects: []             # project names surfaced first in briefs
packs:                     # connector packs
  calendar: none           # none | available | connected
  email: none
  meetings: none
  slack: none
  crm: none
sources:                   # scope of each connected pack, in plain words; "" when not connected
  calendar: ""             # e.g. "Work calendar"
  email: ""                # e.g. "Gmail label: Brain"
  meetings: ""             # e.g. "Fathom, my recordings"
  slack: ""                # e.g. "saved items"
  crm: ""                  # e.g. "HubSpot deals I own"
schedules: []              # scheduled tasks the owner confirmed: {name, when, skill}
class:                     # set only when the tools came through a class or workshop
  code: ""                 # the class code the instructor gave, e.g. ET-2026-10-13; "" when none
  joined: ""               # YYYY-MM-DD the operator was first set up; written once
```

## Field notes

- **`version`**: schema version of this file, currently `3`. A `version: 1`
  file is still valid and simply has no `class` block; readers treat a
  missing block as `code: ""`. A `version: 2` file has no `sources` or
  `schedules` block; readers treat them as empty. `brain-setup-activate`
  writes `version: 3` the first time it writes either block. A future operator release that changes the
  shape of this file bumps it; no skill in V1 needs to branch on it, but
  every writer sets it so a later reader can.
- **`principal.name`**: the plain name of the person this brain works for,
  exactly as they gave it in the interview. Not a HubSpot ID, not a vault
  username, just their name.
- **`principal.role`**: their role, in their own words, not a normalized job
  title. "I run a small landscaping crew" is a fine value; do not rewrite it
  into "Owner/Operator" or any other canonical form.
- **`guide_name`**: optional. The short name the owner gave their guide, such
  as "Sage", exactly as they said it. `""` means no name was chosen, and a
  file with no `guide_name` key is the same thing. It is written by
  `brain-setup-routines` (folded into the first interview question) or by
  `brain-guide` when the owner names the guide later. It does not change
  `version`: readers treat a missing key as `""`.
- **`cadence.daily_brief`**: `morning` if the owner wants a daily brief
  produced each morning, `on-demand` if they only want one when they ask.
  There is no time-of-day value here; V1 has no scheduler of its own, so this
  only records intent for whatever triggers the brain-routine-morning skill.
- **`cadence.evening_wrap`**: `on` or `off`. Whether the owner wants an
  evening wrap-up at all.
- **`cadence.weekly_review`**: `friday`, `sunday`, or `on-demand`. Which day
  the owner wants their weekly review, or that they only want one when asked.
- **`quiet_zones`**: a list of folder paths, relative to the vault root, that
  every operator skill treats as off-limits: no reading their contents, no
  listing what's inside them, no summarizing them, no mentioning what they
  contain even in passing. An empty list means the owner has not named any
  quiet zones yet, not that none will ever exist. Paths are folders, not
  individual files; a skill honors the whole subtree under a listed path.
- **`focus.areas`**: area names, in the owner's own vocabulary, that briefs
  and reviews surface first. Matched by name against whatever the vault's
  `areas_root` actually contains; an entry that does not resolve to a real
  area is not an error, it is just not surfaced until one does.
- **`focus.projects`**: the same idea for project names against
  `projects_root`.
- **`packs`**: one key per connector pack: `calendar`, `email`, `meetings`,
  `slack`, `crm`. Values: `none` (not used), `available` (the owner uses the
  tool; set by `brain-setup-routines`; activates nothing), or `connected`
  (the owner said yes to capturing from it; set only by
  `brain-setup-activate`). A connector-aware skill acts on a pack only when
  it reads `connected` AND the session has a working connector for it;
  otherwise it degrades to vault-only behavior silently. No skill fails,
  blocks, or nags because a pack is not connected.
- **`sources`**: the owner's confirmed scope for each connected pack, in
  plain words (which calendar, which email label, which Slack channels).
  A hint for `brain-capture-sources` and `brain-routine-morning`, never a
  credential. Empty string when not connected.
- **`schedules`**: one entry per scheduled task the owner confirmed in
  `brain-setup-activate`: `name` (as it appears in their scheduler), `when`
  (in words), and `skill`. `brain-track-dashboards` compares it with
  `Dashboards/Usage.md` to show missed runs. It records intent; the schedule
  itself lives in the owner's scheduler.
- **`class.code`**: the class code exactly as the instructor gave it, or `""`.
  It tags the setup receipt and the header of `Dashboards/Usage.md` so an
  instructor can see a class worked. It is never a person's name, and nothing
  sends it anywhere.
- **`class.joined`**: `YYYY-MM-DD`, set on the first run to that day's date
  and never changed on a re-run. A file upgraded from version 1 on a re-run
  leaves `joined` empty; an empty value means the operator was set up before
  release 1.0.4, not that the date is unknown to the owner.

## Clarifications carried from the design

1. **Standalone file at the vault root; the builder's `brain.yml` lives in
   the vault's hidden settings folder.** `operator.yml` is written at
   `vault_root`; `.claude/brain.yml` is a separate file in a separate
   location. Do not merge the two or nest one inside the other.
2. **The builder's file stays purely structural.** `brain.yml` never grows an
   operator-shaped key, and `operator.yml` never grows a builder-shaped key
   like a folder-naming convention. Each file answers a different question:
   `brain.yml` answers "what is this vault," `operator.yml` answers "how does
   this owner want it run."
3. **Only `connected` activates anything, and only with the owner's yes.**
   `available` is a fact, not a switch. `connected` is written only after the
   owner said yes to a specific tool and scope in `brain-setup-activate`, and
   is acted on only when the session actually has that connector.
