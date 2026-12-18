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

## Start with your guide

Not sure what to do next? Ask: **"What can you do?"** Your guide tells you in plain words what your brain can do, points you to the right routine for what you want, and suggests what to do next based on what is already set up. **Give your guide a name.** When you set up your brain, Claude asks what you want to call it, like Sage or Penny. A guide with a name gets used more, because it feels like someone you can ask. You can skip it and name it later.

## Helpers that work on their own

Besides the routines you ask for, five agents do background work and report back. They suit jobs that repeat or can run side by side. None of them sends or posts anything for you, and each one works only inside your own notes.

| Agent | What it does |
|---|---|
| **Capturer** | Pulls in your new meetings, labeled email, saved Slack messages and followed CRM records, read only, never the same item twice. |
| **Thread keeper** | Keeps your open loops aging and your to-do list ranked. Never checks off a task for you. |
| **Gardener** | Sweeps your brain weekly for stale projects and loose ends, then writes one cleanup plan and waits for your yes before moving anything. |
| **Advisor** | Runs one seat from your advisory bench, so a board can run several seats side by side. |
| **Pulse** | Refreshes the note on a person, company or project with what is new and how it is going, with sources. |

Ask your guide to start one, or put it on a schedule. Try the capturer and the gardener on a small test folder first, because they write into your notes.

Want the full list? The [plugin README](https://github.com/augusto-plugins/personal-second-brain/tree/main/plugins/personal-second-brain) explains every skill and agent, with the phrases that start each one.

## What it does for your people

A brain gets more valuable when the right people can see the right slice of it. Personal Second Brain can publish a safe, redacted slice of your brain to someone you name, say Mary on your team, and keep it fresh. She sees what she needs to move work forward. You decide what is shared, and everything else stays private. When someone shares a slice with you, the plugin files it beside your own notes, clearly separate.

Sharing is optional. Start with a brain that only you use, and add people when you are ready.

## Want help activating it?

If you want a hand setting this up for yourself, or putting AI to work across your company, [start here](https://augusto.digital/start).

## Install

You need the Claude desktop app on a paid plan: Pro, Max, Team or Enterprise. Plugins are not available on the free plan.

1. Open Claude. Go to **Plugins**, then **Add**, then **Add marketplace**, then **Add from a repository**.
2. Enter `augusto-plugins/marketplace`, Augusto's plugin marketplace. Leave **Sync automatically** on and click **Sync**.
3. Click **Add** next to **Personal Second Brain**.
4. Claude shows **This plugin includes local MCP servers**. That is the sharing engine, and it runs only on your computer. Click **Continue**.

**In Claude Code:**

```
/plugin marketplace add augusto-plugins/marketplace
/plugin install personal-second-brain@augusto
```

New versions come to you through Claude. The full steps, including how to check for updates, are in [INSTALL.md](INSTALL.md).

### Prefer your own marketplace?

Want to control which version you run, or offer the plugin to everyone at your company? Install it from a marketplace you own instead. There are two ways:

- **Make a private copy of Augusto's marketplace.** Import `augusto-plugins/marketplace` into your own GitHub account or organization at [github.com/new/import](https://github.com/new/import) and choose **Private**. Then add your copy in step 2 above, or have your Claude admin sync it as your company's marketplace. Use a copy, not a fork: GitHub does not let a fork of a public repository be private, and Claude accepts only a private or internal repository as a company marketplace.
- **Add the plugin to a marketplace you already run.** It takes one entry in that marketplace's `marketplace.json`.

The steps for both are in [Install from your own marketplace](INSTALL.md#install-from-your-own-marketplace).

## Get started in 15 minutes

1. Make an empty folder for your brain, for example `Documents/Personal Brain`.
2. In Claude, open **Cowork** and connect that folder.
3. Say: **"Help me set up a second brain."** Claude asks four short questions and builds the structure.
4. Say: **"Activate my brain."** Claude walks you through the parts that make it yours: one area for each business plus one for your personal life, what matters in each, your schedule and your dashboards. Pause and pick it back up whenever you like.
5. Tomorrow morning, say: **"Give me my daily brief."**
6. Any time you are not sure what to do next, say: **"What can you do?"**

Already have a folder full of notes? Connect it and say **"Convert my notes into a second brain."** Nothing is deleted. Claude proposes a plan and moves files only after you agree.

## Go deeper with AI activation

Your brain is where AI starts working for you. If you want to take that further across your whole team, Augusto helps mid-market companies put AI to work for their people. See where it would help most.

<a href="https://augusto.digital/start/"><img src="assets/btn-assessment.png" alt="Get Your AI Assessment" height="56" /></a>

## Put it to work for a team or a class

Teaching with it or coaching a group? The [Trainer Guide](TRAINER-GUIDE.md) has what you need. Want a brain your whole organization shares, governed and in the cloud? That is what Augusto builds. See [augusto.digital](https://augusto.digital).

## Support

Questions, or something not working? Email [support@augustodigital.com](mailto:support@augustodigital.com).

## License

MIT. See [LICENSE](LICENSE). The Augusto name and logo are trademarks of Augusto Digital LLC and are not covered by the license. See [NOTICE](NOTICE).

Made by [Augusto Digital](https://augusto.digital), the AI Activation Partner. Put AI to work for your people. Created by [Brian Anderson](https://www.linkedin.com/in/brian-s-anderson).
