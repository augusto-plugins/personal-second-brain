// Is the vendored engine still the engine this plugin ships?
//
// Compares the payload install-engine WOULD install against the payload
// installed at the stable path. Content, never version numbers: the plugin
// version bumps for documentation and skill-prose changes that do not touch a
// line of engine code, and a check that cried wolf on those would be ignored
// by the time it had something real to say.
//
// Run from the plugin. Unlike publish-brain, this needs BOTH sides present, and
// the plugin side is only guaranteed here.
//
// Usage: check-engine [--json]
//
// Exit codes:
//   0  current        the installed payload is the one this plugin ships
//   1  stale          it is not (or it is the old Python engine); re-run install-engine
//   2  not_installed  nothing vendored yet; run install-engine
//   3  could not check

import path from "node:path";
import * as engineStamp from "../engine_stamp.mjs";
import { pyDumps } from "../pycompat.mjs";
import { processIo } from "../publish.mjs";
import { brainSharingHome } from "./paths.mjs";

const HELP = [
  "Is the vendored engine still the engine this plugin ships?",
  "",
  "Compares the payload install-engine WOULD install against the payload",
  "installed at the stable path. Content, never version numbers.",
  "",
  "Usage: check-engine [--json]",
  "",
  "Exit codes:",
  "  0  current        the installed payload is the one this plugin ships",
  "  1  stale          it is not (or it is the old Python engine); re-run install-engine",
  "  2  not_installed  nothing vendored yet; run install-engine",
  "  3  could not check",
];

export function run(argv, { engineDir, io = processIo } = {}) {
  const out = (s) => io.stdout.write(s + "\n");
  let json = false;
  for (const a of argv) {
    if (a === "--json") json = true;
    else if (a === "-h" || a === "--help") {
      for (const line of HELP) out(line);
      return 0;
    } else {
      io.stderr.write(`check-engine: unknown argument '${a}'\n`);
      return 1;
    }
  }

  const vendored = path.join(brainSharingHome(), "engine", "current");
  let result;
  try {
    result = engineStamp.compare(engineDir, vendored);
  } catch (e) {
    io.stderr.write(`check-engine: could not check: ${e.message}\n`);
    return 3;
  }
  const status = result.status;

  if (json) {
    out(pyDumps(result, { indent: 2, sortKeys: true }));
  } else {
    const stamp = result.stamp || {};
    const version = stamp.engine_version ?? "unknown";
    const installed = stamp.installed_at ?? "unknown";
    const here = (result.plugin_digest || "").slice(0, 12);
    const there = (result.vendored_digest || "").slice(0, 12);
    if (status === "not_installed") {
      out(`NOT INSTALLED: nothing vendored at ${vendored}`);
      out("  Run install-engine, then point your launcher at: node current/brain-share.mjs publish-brain");
    } else if (status === "legacy_python") {
      out(`OLD PYTHON ENGINE: the engine vendored at ${vendored} is the Python one from before the Node port`);
      out("  It still publishes, but this plugin no longer ships it, and it needs Python 3.9 or later.");
      out("  Run install-engine to replace it, then change any scheduled job or launcher that ran");
      out("  publish-brain to run: node <engine home>/engine/current/brain-share.mjs publish-brain");
    } else if (status === "current") {
      out(`CURRENT: vendored engine ${version} is the payload this plugin ships`);
      out(`  payload   ${there}`);
      out(`  installed ${installed}`);
    } else {
      out(`STALE: vendored engine ${version} is NOT the payload this plugin ships`);
      out(`  vendored  ${there}  (installed ${installed})`);
      out(`  plugin    ${here}`);
      out("  Re-run install-engine. Scheduled jobs keep using the old copy until you do.");
    }
  }
  return { current: 0, stale: 1, legacy_python: 1, not_installed: 2 }[status];
}
