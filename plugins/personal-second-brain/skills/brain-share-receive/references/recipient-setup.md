# Recipient setup, once per sender

## Getting a Drive share onto this computer

A folder someone shares in Google Drive appears under "Shared with me" on
the web and does NOT sync to the recipient's computer by itself. The
recipe, in the recipient's own words:

1. Install Google Drive for Desktop and sign in, if it is not already
   running.
2. Open drive.google.com, click "Shared with me" in the left sidebar,
   find the shared folder, right-click it, choose "Organize", then
   "Add shortcut", and place the shortcut anywhere in My Drive.
3. The folder now appears on this computer inside the Google Drive
   location (on a Mac, under Google Drive > My Drive; on Windows, under
   the Google Drive letter). Right-click it there and choose
   "Make available offline" so the notes are real files on disk rather
   than placeholders that download on open; an agent reading the share
   needs them present.
4. That on-disk folder is the "synced folder" the skill's step 1 places
   into the vault.

The shortcut is the recipient's own; removing it stops the sync for them
without affecting the sender or anyone else the folder is shared with.

## The folder convention

One folder per sender: `30 - Resources/Shared/<Sender>/`. A projection is
reference material from the recipient's point of view; it is not their
ongoing responsibility (`10 - Areas`) and has no goal or finish line of
their own (`20 - Projects`). One folder per sender scales to any number of
senders without collisions.

## The read-only rule

The shared folder is the sender's, refreshed on the sender's schedule.
The sync mechanism already protects files the recipient adds from being
deleted, but that is a safety net, not an invitation: the recipient's own
thinking about a shared note belongs in their own notes elsewhere in the
vault, linked back with a normal `[[wikilink]]`. Treat everything under
`30 - Resources/Shared/` as read-only, full stop.

## Keeping housekeeping agents out

Path-based exclusion is the mechanism, deliberately: folders, not
frontmatter, answer "what kind of thing is this," and a path rule cannot
be silently lost the way a per-note field can. Add this line to any
housekeeping automation's instructions:

> Never propose a merge, archive, rename, edit, or deletion for anything
> under `30 - Resources/Shared/`. Those folders are foreign-owned,
> schedule-refreshed projections; they are read, never managed.

## The cursor file

`.claude/state/brain-connect-<sender-slug>-cursor.json`, in the
recipient's own vault. It records what the recipient has already seen, so
"what's new" is a comparison the recipient's side can answer alone. The
sender never sees it, and deleting it merely resets "what's new" to
"everything".

It comes in two shapes, depending on what the share offered when it was
written: the manifest's file list with hashes plus the publish timestamp,
or, for a share with no manifest, the folder's file list with each file's
size and modification time standing in for hashes. A cursor holding
hashes is the precise one, and the skill will not downgrade it to the
folder-only shape once it has them.

## No vault yet?

`brain-share-receive` assumes an existing vault structured by the conventions.
A recipient with no vault runs `brain-setup-new` first; it stands one up
in one conversation.
