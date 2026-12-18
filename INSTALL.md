<!-- This file is replaced at every release. Edit the source copy, not this one. -->

# Personal Second Brain by Augusto: install and first day

*Made by [Augusto Digital](https://augusto.digital). Created by [Brian Anderson](https://www.linkedin.com/in/brian-s-anderson).*

## What you are installing

One plugin for Claude, **Personal Second Brain**. It sets up your brain and keeps it organized, runs it day to day (a morning brief, an evening wrap, inbox triage, your action list, and a weekly review), and can later share safe slices of it with people you name.

Your brain is a folder of plain text notes on your own computer. You own it. Nothing leaves your computer unless you set up sharing yourself.

## Before you start

- Claude on a paid plan: Pro, Max, Team or Enterprise. The free plan cannot install plugins.
- The Claude desktop app on a Mac or Windows. Your brain lives in a folder on that computer.
- Nothing else to install for sharing. It runs inside Claude Desktop, on Windows and on a Mac. If sharing will not start, quit Claude completely, reopen it, and check that Personal Second Brain is switched on in your plugin list.
- Obsidian (free) is the nicest way to read and edit your notes. Any text editor works.
- If you use Claude through your company's plan, your company's Claude admin may need to allow plugins from outside the company.

## Install the plugin (once)

Personal Second Brain installs from Augusto's public plugin marketplace, `augusto-plugins/marketplace`, so new versions come to you through Claude.

1. Open Claude. Go to **Customize**, then **Plugins**, then **Add**, then **Add marketplace**, then **Add from a repository**.
2. Enter `augusto-plugins/marketplace`. Leave **Sync automatically** switched on (it starts on), then click **Sync**. If Claude asks, choose **Connect GitHub** and sign in.
3. Click **Add** next to **Personal Second Brain**.
4. Claude shows **This plugin includes local MCP servers** and warns that installing grants access to your computer. That is the sharing engine, and it runs only on your computer. Click **Continue**.

## Set up your brain (about 15 minutes)

1. Make an empty folder for your brain, for example `Documents/Personal Brain`.
2. In the Claude desktop app, open **Cowork** and connect that folder.
3. Say: **"Help me set up a second brain."** Claude asks four short questions and builds the folder structure for you.
4. Then say: **"Set me up as the operator of this brain."** Claude asks about your routines. When it asks for a class code, say you do not have one.
5. Then say: **"Activate my brain."** Claude walks you through five steps you can pause between: one area for each business plus one for your personal life, what matters in each, your tools (optional, read only), your schedule, and your dashboards. Now or later is fine. Say **"Continue activating my brain"** to pick up where you left off.

Already have a folder full of notes? Connect that folder instead and say: **"Convert my notes into a second brain."** Nothing is deleted; Claude proposes a plan and moves files only after you agree.

## Every day

- Morning: **"Give me my daily brief."**
- During the day: drop notes, links and thoughts into your `Inbox` folder.
- Evening: **"Wrap up my day."**
- When the inbox fills up: **"Process my inbox."**
- Friday: **"Run my weekly review."**
- After a meeting: paste the notes or transcript and say **"Capture this meeting."**
- Want the brief to arrive by itself? Activation sets that up with you. To do it by hand, click **Scheduled** in Claude Desktop, then **New task**, then **Create with Claude**, and say: **"Schedule a task called Morning brief. Run it every weekday at 7:30am in my brain folder. The instructions are: Give me my daily brief."** Click **Run now** once and allow what it asks. Your computer must be awake and Claude open at that time.
- Away from your desk? Make your brain a project once (**Projects**, **+**, **Use an existing folder**). Then **Dispatch**, on your computer or in the Claude mobile app, runs brain work in the background: **"In my My Brain project, capture this meeting."** Pro and Max plans today.

## Updating

- New versions come through Claude, but not always right away. To check now, go to **Customize**, then **Plugins**, then **Add**, then **Manage marketplaces**, open the menu next to `augusto`, and choose **Check for updates**.
- Added `augusto-plugins/personal-second-brain` as your marketplace when the plugin first launched? It keeps working and keeps getting updates, so you do not need to switch.
- Had Personal Second Brain Builder and Operator from before version 2.0.0? Claude removes them when it picks up 2.0.0: click **Add** next to **Personal Second Brain** to install the one that replaces them. Your notes are not touched.

## Help

- Something broken or confusing: email support@augustodigital.com.
- Free lessons and help for teams: augusto.digital.
- Your brain keeps a one-line log of each routine you run, in `Dashboards/Usage.md`. Nothing is sent anywhere.

## Install from your own marketplace

The steps above install from Augusto's public marketplace. If you would rather install from a marketplace you own, because you want to decide when new versions reach you or you are a Claude admin offering the plugin to your whole company, pick one of these two ways.

### Option 1: make a private copy of Augusto's marketplace

Best if you do not run a plugin marketplace yet.

1. On GitHub, go to [github.com/new/import](https://github.com/new/import). Paste `https://github.com/augusto-plugins/marketplace` as the source, pick your account or your company's organization as the owner, choose **Private**, and click **Begin import**. Use a copy, not a fork: GitHub does not let a fork of a public repository be private, and Claude accepts only a private or internal repository as a company marketplace.
2. Add your copy:
   - **For yourself:** follow the install steps above, but enter your copy (for example `your-account/marketplace`) in step 2. If Claude asks, choose **Connect GitHub** and sign in so it can read your private repository.
   - **For your company:** see "Offer it to your whole company" below.

Your copy lists the plugin and points at its public repository, so new versions still arrive whenever your marketplace syncs. To hold a version until you choose to move, add a `sha` field to the plugin's `source` in your copy's `.claude-plugin/marketplace.json`, and change it when you are ready.

### Option 2: add the plugin to a marketplace you already run

Best if you or your company already has a plugin marketplace. Add this entry to the `plugins` list in its `.claude-plugin/marketplace.json`, then commit and push:

    {
      "name": "personal-second-brain",
      "source": {
        "source": "git-subdir",
        "url": "augusto-plugins/personal-second-brain",
        "path": "plugins/personal-second-brain"
      },
      "description": "Personal Second Brain by Augusto Digital.",
      "category": "productivity"
    }

The entry points at a public repository, and Claude fetches that source without credentials, so your marketplace itself can stay private. To control upgrades, add a `sha` field to the source and change it when you are ready. Copying the `plugins/personal-second-brain` folder into your repository and using a relative path also works, but then you carry the updates.

### Offer it to your whole company

For a Claude admin, after Option 1 or Option 2:

1. In Claude, go to **Organization settings**, then **Plugins & skills**, then **Marketplaces**. Sync your private marketplace repository from GitHub, or click **Re-sync** if it is already synced.
2. In **Inventory**, set Personal Second Brain to **Available to install** or **Installed by default**. Members then enable it from their plugin list.

New releases reach your members when the marketplace next syncs, so click **Re-sync** after a release if you want it sooner.

If your admin lets members add their own marketplaces, each person can still follow the install steps above. If a company policy blocks that, your admin can allow the repositories `augusto-plugins/marketplace` and `augusto-plugins/personal-second-brain`. The marketplace lists the plugin, and Claude fetches the plugin itself from its own repository.

## For Claude Code users

If you installed in Claude Desktop as above and you sign in to Claude Code with the same account, Claude Code picks up the plugin the next time you start it.

Using only Claude Code? In a terminal:

    claude plugin marketplace add augusto-plugins/marketplace
    claude plugin install personal-second-brain@augusto

With your own marketplace, use your repository in the first command and your marketplace's name after the `@`. Claude Code reads a private repository with the git sign-in you already use for GitHub.

The same phrases work in Claude Code. To run them on a schedule there, use the Code tab's **Routines** instead of Cowork scheduled tasks: **Routines**, **New routine**, **Local**, your brain folder as the working folder, the phrase as the instructions, schedule **Weekdays**. Choose **Local**: a cloud routine cannot see a folder on your computer.

---

Personal Second Brain is made by Augusto Digital, the AI Activation Partner for mid-market companies.
When you are ready for a brain your whole team shares, that is what we build. augusto.digital
