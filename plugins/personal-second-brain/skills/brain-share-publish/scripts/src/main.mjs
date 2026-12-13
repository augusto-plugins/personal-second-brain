// brain-share: one file, several jobs. The MCP server and the four tools the
// skills call are subcommands of it.
//
//   node brain-share.mjs mcp               the stdio MCP server
//   node brain-share.mjs publish-brain     publish a share from a brain
//   node brain-share.mjs check-engine      is the vendored copy current?
//   node brain-share.mjs install-engine    vendor this file to a stable path
//   node brain-share.mjs verify-parity     compare two engines on one brain
//
// Two more are internal: `publish` (what publish-brain runs) and `parity-run`
// (what verify-parity runs in each engine).

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { isoNow, pyDumps } from "./pycompat.mjs";
import * as publish from "./publish.mjs";
import * as publishBrain from "./cli/publish_brain.mjs";
import * as checkEngine from "./cli/check_engine.mjs";
import * as installEngine from "./cli/install_engine.mjs";
import * as verifyParity from "./cli/verify_parity.mjs";
import { engineFile, pluginVersion } from "./cli/paths.mjs";
import * as jsonrpc from "./bridge/jsonrpc.mjs";
import * as tools from "./bridge/tools.mjs";
import * as engineOps from "./bridge/engine_ops.mjs";
import * as store from "./bridge/store.mjs";

export { publish, engineOps, tools, jsonrpc, store };

const USAGE = `brain-share: the sharing engine for Personal Second Brain

Usage: node brain-share.mjs <command> [args]

  mcp             run the MCP server on stdio (the plugin starts it)
  publish-brain   publish a redacted projection: [--dry-run] [--config <name>.yml] [--brain <path to brain.yml>]
  check-engine    is the vendored engine current? [--json]
  install-engine  vendor this engine to ~/.local/share/brain-sharing/engine
  verify-parity   verify-parity <brain-root> <old-engine-dir> <config-name.yml>
`;

function serverLog(text) {
  try {
    fs.appendFileSync(path.join(store.dataDir(), "refresh.log"), `${isoNow()} ${text}\n`, "utf8");
  } catch {
    // logging must never take the server down
  }
}

async function startupRefresh() {
  try {
    const results = await engineOps.refreshDue();
    serverLog(`startup refresh: ${pyDumps(results)}`);
  } catch (e) {
    serverLog(`startup refresh crashed: ${e?.constructor?.name}(${JSON.stringify(e?.message)})`);
  }
}

async function runMcp(file) {
  // MCP frames are UTF-8 lines with LF endings on every platform; Node's
  // streams already write exactly the string given.
  process.stdin.setEncoding("utf8");
  const version = pluginVersion(path.dirname(file)) ?? "unknown";
  // Best-effort by design: a failed refresh is logged and visible in status,
  // and must never break Desktop startup or the transport.
  startupRefresh();
  await jsonrpc.serve(process.stdin, process.stdout, tools.TOOLS, tools.dispatch, "brain-share", version);
  // The client closed the pipe. A refresh may still be running; the server
  // exits regardless, as it always has.
  process.stdout.write("", () => process.exit(0));
}

async function main(argv) {
  const file = engineFile(import.meta.url);
  const engineDir = path.dirname(file);
  const [cmd, ...rest] = argv;
  switch (cmd) {
    case "mcp":
      return runMcp(file);
    case "publish-brain":
      process.exitCode = publishBrain.run(rest, { engineFile: file });
      return undefined;
    case "check-engine":
      process.exitCode = checkEngine.run(rest, { engineDir });
      return undefined;
    case "install-engine":
      process.exitCode = installEngine.run(rest, { engineDir });
      return undefined;
    case "verify-parity":
      process.exitCode = verifyParity.run(rest);
      return undefined;
    case "publish":
      process.exitCode = publish.main(rest);
      return undefined;
    case "parity-run":
      process.exitCode = verifyParity.parityRun(rest);
      return undefined;
    case undefined:
    case "-h":
    case "--help":
    case "help":
      process.stdout.write(USAGE);
      return undefined;
    default:
      process.stderr.write(`brain-share: unknown command '${cmd}'\n\n${USAGE}`);
      process.exitCode = 1;
      return undefined;
  }
}

// Run only when this file is the entry point, so the parity script and the
// tests can import the engine from the bundle without starting anything.
const isEntry = (() => {
  try {
    return process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
})();
if (isEntry) {
  main(process.argv.slice(2)).catch((e) => {
    process.stderr.write(`brain-share: ${e?.stack ?? e}\n`);
    process.exitCode = 1;
  });
}
