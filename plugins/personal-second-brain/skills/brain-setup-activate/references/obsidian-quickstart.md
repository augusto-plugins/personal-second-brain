# Obsidian quick start

Obsidian is the window; Claude is the operator. The vault is a plain folder
of markdown files, so Obsidian never needs to be running for Claude to work,
and nothing here requires a paid plan or a community plugin.

Walk the owner through these one step at a time, waiting for each.

## 1. Open the vault

1. Install Obsidian from obsidian.md.
2. Choose **Open folder as vault** and pick the brain folder (the one that
   holds `00 - Inbox`, `10 - Areas` and the rest). Do not create a new vault;
   that makes an empty folder.
3. If Obsidian asks whether to trust the author and enable plugins, the
   default (restricted mode on) is fine.

## 2. Five settings that matter

Open **Settings** (gear icon, bottom left).

1. **Files and links → Default location for new notes**: "In the folder
   specified below", set to `00 - Inbox`. New notes land in the inbox, where
   triage finds them.
2. **Files and links → Use [[Wikilinks]]**: on. **Automatically update
   internal links**: on.
3. **Files and links → Default location for new attachments**: a subfolder,
   for example `30 - Resources/Attachments`, so images stop cluttering the
   root.
4. **Core plugins → Daily notes**: on. In its options set the folder to
   `Daily Notes`, the date format to `YYYY-MM-DD`, and the template to
   `90 - Templates/Daily Note`. The morning brief writes to this same note.
5. **Core plugins → Templates**: on, with the template folder set to
   `90 - Templates`.

## 3. Make Home the front door

- Open `Dashboards/Home.md`, then right click its tab and choose **Pin**.
- Add it to **Bookmarks** (core plugin, on by default) so it is one click
  away on desktop and mobile.
- Optional: the community plugin "Homepage" opens Home every time Obsidian
  starts. Only suggest it if the owner is comfortable turning off restricted
  mode.

## 4. Five things to know

- **Links are the point.** Type `[[` and start a name to link any note. The
  routines link everything they write, so following links is how the owner
  moves around.
- **Backlinks** (right sidebar) show every note that mentions the one open.
  On a person or project note, this is the history.
- **Quick switcher** (Cmd or Ctrl + O) opens any note by name. Faster than
  the file tree.
- **Search** (Cmd or Ctrl + Shift + F) searches every note.
- **Graph view** is nice to look at but not how anyone works day to day.

## 5. Habits that keep it working

- Capture fast into the inbox; never stop to file. Triage does that.
- Write personal notes outside the generated sections of a dashboard. The
  sections between `brain:auto` markers are rewritten on every refresh.
- Edit a domain's Context section whenever priorities change. It is the
  most read text in the vault.
- Do not rename notes by hand casually; moving is safe, renaming breaks
  links Obsidian does not catch in other tools.

## 6. Mobile and sync

Obsidian Sync, iCloud, or a synced Drive folder all work. Scheduled routines
run on the computer that holds the folder, so the phone reads what that
computer wrote. If the vault lives in a cloud folder, keep it set to "always
available offline" on the computer that runs the routines.
