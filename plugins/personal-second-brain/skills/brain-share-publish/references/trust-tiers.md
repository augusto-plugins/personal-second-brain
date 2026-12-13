# Trust tiers

Four tiers. **They describe trust, not employment status.** A contractor you would
show anything to is an `insider`; an employee kept at arm's length is
`arms-length`. Naming them by job title makes a clearance map misleading.

| Tier | Default packs | Household walled | Notes |
|---|---|---|---|
| `assistant` | strip-morale, strip-client-satisfaction, strip-augusto-context | yes | An assistant who is not inner-circle. |
| `insider` | none | yes | Near-peer trust. `self_redact` required. |
| `arms-length` | strip-morale, strip-client-satisfaction, strip-augusto-context | yes | Outside the circle of trust. In a mixed audience they are the binding constraint. |
| `family-principal` | none | **no** | The only tier that unlocks household content. |

## Union of clearances

A topic config names an `audience` rather than a `recipient`, and its redaction is
the **union of every member's tier**. A group folder is therefore exactly as open
as its least-cleared reader, and adding a member can only tighten it. A topic
config must not declare `packs`; the union is the only source.

## self_redact

Names a recipient's own note in the brain. Their own copy loses the owner's private
read on them, while everyone else's notes keep theirs. This exists because a
performance assessment arriving through a synced folder is not the same as a
conversation. Required for internal tiers.

The packs this strips are the brain's declared `self_redact_packs` (see
[brain-yml.md](brain-yml.md)), or, when a brain has not declared them, whichever
of the conventionally named `strip-morale` and `strip-augusto-context` packs
exist in that brain's library. There is no fixed set baked into the engine: a
brain that names its packs differently and never declares `self_redact_packs`
gets a refusal, not a silent no-op, the moment a config sets `self_redact`.
