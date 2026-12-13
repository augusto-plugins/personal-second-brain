// Publish a redacted projection for one recipient or topic.
// Usage: publish-brain [--dry-run] [--config <name>.yml] [--brain <path to brain.yml>]
//
// Resolves the brain from .claude/brain.yml (searching upward from the current
// directory unless --brain is given), prints which engine is running, then
// publishes.

import fs from "node:fs";
import path from "node:path";
import * as brainConfig from "../brain_config.mjs";
import * as engineStamp from "../engine_stamp.mjs";
import * as publish from "../publish.mjs";

const USAGE = [
  "Usage: publish-brain [--dry-run] [--config <name>.yml] [--brain <path to brain.yml>]",
  "",
  "Publishes a redacted projection for one recipient or topic, using the",
  "vendored engine. With no --config, brain.yml's default_config decides.",
  "",
  "Run check-engine (from the plugin) to see whether this vendored copy is",
  "still the engine the plugin ships.",
];

// Python's f"{x:.0f}": ties go to the even integer.
function roundHalfEven(x) {
  const floor = Math.floor(x);
  const diff = x - floor;
  if (diff > 0.5) return floor + 1;
  if (diff < 0.5) return floor;
  return floor % 2 === 0 ? floor : floor + 1;
}

/** The provenance line, so a stale vendored copy is visible in the log rather
 *  than silent. Best-effort by construction: provenance must never be the
 *  reason a scheduled publish fails. */
export function provenanceLine(engineFilePath, brainName) {
  const engineDir = path.dirname(engineFilePath);
  let version = path.basename(engineDir);
  // Where the platform has no symlinks, install-engine makes `current` a copy,
  // so the name is "current" rather than the version. The install stamp beside
  // it knows the version.
  if (version === "current") {
    try {
      version = (engineStamp.readStamp(engineDir) || {}).engine_version || "current";
    } catch {
      version = "current";
    }
  }
  let age = "unknown";
  try {
    const m = fs.statSync(engineFilePath).mtimeMs / 1000;
    age = `${roundHalfEven((Date.now() / 1000 - m) / 86400)}d old`;
  } catch {
    age = "unknown";
  }
  let payload = "unknown";
  try {
    payload = engineStamp.payloadDigest(engineDir).slice(0, 12);
  } catch {
    payload = "unknown";
  }
  return `[brain-share] engine ${version} (${age}, payload ${payload}), brain '${String(brainName).replace(/ /g, "_")}', node ${process.execPath}`;
}

export function run(argv, { engineFile, io = publish.processIo, cwd = process.cwd() } = {}) {
  const out = (s) => io.stdout.write(s + "\n");
  const err = (s) => io.stderr.write(s + "\n");
  let dryRun = false;
  let configName = "";
  let brainYml = "";
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--dry-run") dryRun = true;
    else if (a === "--config" || a === "--brain") {
      if (i + 1 >= argv.length) {
        err(`publish-brain: ${a} needs a value`);
        return 1;
      }
      if (a === "--config") configName = argv[++i];
      else brainYml = argv[++i];
    } else if (a === "-h" || a === "--help") {
      // brain-share's step 0 probes with `publish-brain --help` to decide
      // whether this session can publish at all.
      for (const line of USAGE) out(line);
      return 0;
    } else {
      err(`publish-brain: unknown argument '${a}'`);
      return 1;
    }
  }

  if (!brainYml) {
    try {
      brainYml = brainConfig.find(cwd);
    } catch (e) {
      if (e instanceof brainConfig.BrainConfigError) {
        err(e.message);
        return 1;
      }
      throw e;
    }
  }
  let brain;
  try {
    brain = brainConfig.load(brainYml);
  } catch (e) {
    if (e instanceof brainConfig.BrainConfigError) {
      err(e.message);
      return 1;
    }
    throw e;
  }

  out(provenanceLine(engineFile, brain.brain));

  // A bare invocation must resolve, because a scheduled job calls this with no
  // arguments. brain.yml's default_config names which share that is.
  if (!configName) configName = brain.default_config || "";
  if (!configName) {
    err(`publish-brain: no --config given and no default_config in ${brainYml}.`);
    err("  Either pass --config <name>.yml or add default_config to brain.yml.");
    return 1;
  }
  if (!configName.endsWith(".yml")) configName += ".yml";
  const configFile = path.join(brain.configs, configName);
  if (!fs.existsSync(configFile) || !fs.statSync(configFile).isFile()) {
    err(`publish-brain: no config at ${configFile}`);
    return 1;
  }

  const args = ["--config", configFile, "--vault-root", brain.root, "--brain-name", String(brain.brain)];
  if (dryRun) args.push("--dry-run");
  return publish.main(args, io);
}
