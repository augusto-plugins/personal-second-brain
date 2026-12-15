<!-- This file is replaced at every release. Edit the source copy, not this one. -->

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/banner-dark.png">
    <img src="assets/banner-light.png" alt="Personal Second Brain by Augusto. Your second brain, put to work." width="100%">
  </picture>
</p>

# Personal Second Brain

**A second brain that works for you, and for the people who count on you.** Free, open source, and built for Claude.

Most notes apps stop at storing things. Personal Second Brain puts your notes to work. Every morning Claude reads your brain and tells you what matters today. Every evening it closes the loops. In between, it files your meetings, sorts your inbox, and keeps one ranked list of what you owe and to whom, so nothing slips and the people relying on you are never left waiting.

Your brain is a folder of plain text notes on your own computer. You own it. Nothing leaves your computer unless you set up sharing yourself.

## What it does for you

| When | What Claude does |
|---|---|
| **Morning** | Builds your daily brief: today's priorities, decisions due, projects going stale, follow-ups that are aging. |
| **During the day** | Captures meetings from a transcript or rough notes. Sorts your inbox into the right project or area. Answers "what's happening with Harborline?" from your own notes. |
| **Evening** | Wraps the day: decisions made, follow-ups owed, quick captures, and a prompt to reflect. |
| **Friday** | Runs your weekly review across the week's notes, meetings and open loops. |
| **Always** | Keeps your action list ranked, your open threads aged, and your dashboards current. |

## What it does for your people

A brain gets more valuable when the right people can see the right slice of it. Personal Second Brain can publish a safe, redacted slice of your brain to someone you name, say Mary on your team, and keep it fresh. She sees what she needs to move work forward. You decide what is shared, and everything else stays private. When someone shares a slice with you, the plugin files it beside your own notes, clearly separate.

Sharing is optional. Start with a brain that only you use, and add people when you are ready.

## Install

You need the Claude desktop app on a paid plan: Pro, Max, Team or Enterprise. Plugins are not available on the free plan.

Install from a marketplace you control, not straight from this repository. There are two ways to do that.

**Option 1: make your own private copy of this marketplace.** This is the easiest path if you do not run a marketplace yet.

1. On GitHub, go to [github.com/new/import](https://github.com/new/import). Paste `https://github.com/augusto-plugins/personal-second-brain` as the source, pick your account, name it `personal-second-brain`, choose **Private**, and click **Begin import**. (Use a copy, not a fork. GitHub does not let a fork of a public repository be private.)
2. Open Claude. Go to **Customize**, then **Plugins**, then **Add**, then **Add marketplace**, then **Add from a repository**.
3. Enter your copy, for example `your-account/personal-second-brain`. Leave **Sync automatically** on and click **Sync**. If Claude asks, choose **Connect GitHub** and sign in so it can read your private repository.
4. Click **Add** next to **Personal Second Brain**.
5. Claude shows **This plugin includes local MCP servers**. That is the sharing engine, and it runs only on your computer. Click **Continue**.

**Option 2: add the plugin to a marketplace you already run.** Add this entry to the `plugins` list in your marketplace's `.claude-plugin/marketplace.json`, then sync your marketplace in Claude and click **Add** next to **Personal Second Brain**:

```json
{
  "name": "personal-second-brain",
  "source": {
    "source": "git-subdir",
    "url": "augusto-plugins/personal-second-brain",
    "path": "plugins/personal-second-brain"
  },
  "description": "Personal Second Brain by Augusto: build your own second brain and put it to work."
}
```

Either way, the plugin is listed in a marketplace you own. [INSTALL.md](INSTALL.md) has the full steps, Claude Code commands, and how to take updates.

## Get started in 15 minutes

1. Make an empty folder for your brain, for example `Documents/Personal Brain`.
2. In Claude, open **Cowork** and connect that folder.
3. Say: **"Help me set up a second brain."** Claude asks four short questions and builds the structure.
4. Say: **"Activate my brain."** Claude walks you through the parts that make it yours: one area for each business plus one for your personal life, what matters in each, your schedule and your dashboards. Pause and pick it back up whenever you like.
5. Tomorrow morning, say: **"Give me my daily brief."**

Already have a folder full of notes? Connect it and say **"Convert my notes into a second brain."** Nothing is deleted. Claude proposes a plan and moves files only after you agree.

## Put it to work for a team or a class

Teaching with it or coaching a group? The [Trainer Guide](TRAINER-GUIDE.md) has what you need. Want a brain your whole organization shares, governed and in the cloud? That is what Augusto builds. See [augusto.digital](https://augusto.digital).

## Support

Questions, or something not working? Email [support@augustodigital.com](mailto:support@augustodigital.com).

## License

MIT. See [LICENSE](LICENSE). The Augusto name and logo are trademarks of Augusto Digital LLC and are not covered by the license. See [NOTICE](NOTICE).

Made by [Augusto Digital](https://augusto.digital), the AI Activation Partner. Put AI to work for your people. Created by [Brian Anderson](https://www.linkedin.com/in/brian-s-anderson).
