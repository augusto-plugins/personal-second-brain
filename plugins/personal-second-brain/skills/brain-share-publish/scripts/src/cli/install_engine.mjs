// Vendor this plugin's engine to a stable local path, so a scheduled job never
// points into a versioned plugin cache that moves on update.

import fs from "node:fs";
import path from "node:path";
import * as engineStamp from "../engine_stamp.mjs";
import { isoNow } from "../pycompat.mjs";
import { processIo } from "../publish.mjs";
import { brainSharingHome, pluginRootFrom } from "./paths.mjs";

export function run(argv, { engineDir, io = processIo } = {}) {
  const out = (s) => io.stdout.write(s + "\n");
  const err = (s) => io.stderr.write(s + "\n");
  if (argv.length) {
    err(`install-engine: unknown argument '${argv[0]}'`);
    return 1;
  }

  const pluginJson = path.join(pluginRootFrom(engineDir), ".claude-plugin", "plugin.json");
  if (!fs.existsSync(pluginJson)) {
    err(`install-engine: cannot find plugin.json at ${pluginJson}`);
    return 1;
  }
  const source = path.join(engineDir, engineStamp.ENGINE_FILE);
  if (!fs.existsSync(source)) {
    err(`install-engine: cannot find the bundled engine at ${source}; run it as: node <plugin>/skills/brain-share-publish/scripts/dist/brain-share.mjs install-engine`);
    return 1;
  }
  const version = JSON.parse(fs.readFileSync(pluginJson, "utf8")).version;
  const base = path.join(brainSharingHome(), "engine");
  const dest = path.join(base, version);
  const current = path.join(base, "current");

  // An engine installed before the Node port left a bash launcher in current/.
  // A scheduled job that runs it needs pointing at the new command.
  const hadPythonLauncher = fs.existsSync(path.join(current, "publish-brain"));

  fs.mkdirSync(base, { recursive: true });
  fs.rmSync(dest, { recursive: true, force: true });
  fs.mkdirSync(dest, { recursive: true });
  fs.copyFileSync(source, path.join(dest, engineStamp.ENGINE_FILE));

  // Record what was installed, beside the copy itself. `check-engine` reads
  // this for provenance (which version, when, from where); the staleness
  // verdict comes from re-hashing the files, so a missing stamp costs detail
  // and not the answer. Written after the copy so the digest covers the whole
  // payload.
  const stamp = engineStamp.buildStamp(dest, version, engineDir, isoNow());
  engineStamp.writeStamp(dest, stamp);
  const digest = stamp.payload_sha256.slice(0, 12);

  // `current` is a symlink where the platform has real ones. Windows does not,
  // by default, so there it is a plain copy. The payload stamp travels with it,
  // so check-engine still answers, and publish-brain reads the version from the
  // stamp rather than the name.
  fs.rmSync(current, { recursive: true, force: true });
  let currentNote;
  if (process.platform === "win32") {
    // fs.cpSync is still flagged experimental on Node 18 and prints a warning;
    // the vendored folder is a flat set of files, so copy them one by one.
    fs.mkdirSync(current, { recursive: true });
    for (const name of fs.readdirSync(dest)) fs.copyFileSync(path.join(dest, name), path.join(current, name));
    currentNote = `current is a copy of ${version} (no symlinks on this platform; re-run install-engine after every plugin update)`;
  } else {
    fs.symlinkSync(dest, current, "dir");
    currentNote = `current -> ${fs.readlinkSync(current)}`;
  }

  out(`Vendored engine ${version} to ${dest}`);
  out(`payload ${digest}`);
  out(currentNote);
  out("");
  out("Next: point your launcher at it, for example");
  out(`  node "${path.join(current, engineStamp.ENGINE_FILE)}" publish-brain --brain <path to brain.yml> --config <name>.yml`);
  if (hadPythonLauncher) {
    out("");
    out("The Python launcher that was in current/ (publish-brain) is gone. Any scheduled job or");
    out("symlink that ran it must run the node command above instead.");
  }
  return 0;
}
