import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const SCRIPTS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
export const PLUGIN_ROOT = path.resolve(SCRIPTS, "..", "..", "..");
export const BUNDLE = path.join(SCRIPTS, "dist", "brain-share.mjs");
export const MANIFEST = JSON.parse(fs.readFileSync(path.join(PLUGIN_ROOT, ".claude-plugin", "plugin.json"), "utf8"));
export const SERVER = MANIFEST.mcpServers["brain-share"];

/** The argv the plugin manifest declares, with ${CLAUDE_PLUGIN_ROOT} filled in. */
export const manifestArgv = () => [
  SERVER.command,
  ...SERVER.args.map((a) => a.replace("${CLAUDE_PLUGIN_ROOT}", PLUGIN_ROOT.split(path.sep).join("/"))),
];
