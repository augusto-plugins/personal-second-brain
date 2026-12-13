// The six MCP tools. Definitions and dispatch only; behavior lives in
// engine_ops / walls_writer / configs, which the tests pin directly.

import * as brainConfig from "../brain_config.mjs";
import * as configs from "./configs.mjs";
import * as engineOps from "./engine_ops.mjs";
import { ToolError } from "./jsonrpc.mjs";
import * as wallsWriter from "./walls_writer.mjs";
import { WallError, pyRepr } from "../walls.mjs";
import { ValueError, hasKey, pyDumps, pyTruthy } from "../pycompat.mjs";

const STR_ARRAY = { type: "array", items: { type: "string" } };

export const TOOLS = [
  {
    name: "status",
    description:
      "Which brain is registered, every share's health (last publish, " +
      "whether the output folder exists and is writable, whether its " +
      "scope changed since the owner last approved it), and a " +
      "sandboxed proof that publishing " +
      "fails closed without walls. Pass vault_path once to register " +
      "the brain; omit it afterwards.",
    inputSchema: {
      type: "object",
      properties: { vault_path: { type: "string" } },
    },
  },
  {
    name: "write_walls",
    description:
      "Add walls from the walls interview to this brain's " +
      "brain_walls.py. Append-only: this tool can strengthen " +
      "protection, never weaken it. Removing a wall is a hand edit " +
      "reviewed like code.",
    inputSchema: {
      type: "object",
      properties: {
        path_walls: STR_ARRAY,
        content_patterns: STR_ARRAY,
        household_path_walls: STR_ARRAY,
        household_content_patterns: STR_ARRAY,
      },
    },
  },
  {
    name: "write_share_config",
    description:
      "Write _library.yml, a recipient config, or a topic config into " +
      "the brain's shared-brain directory. Refuses a topic config that " +
      "declares packs, and refuses to overwrite without amend=true.",
    inputSchema: {
      type: "object",
      properties: {
        filename: { type: "string" },
        yaml_text: { type: "string" },
        amend: { type: "boolean" },
      },
      required: ["filename", "yaml_text"],
    },
  },
  {
    name: "dry_run",
    description:
      "Resolve a share and report what would publish: file list, " +
      "per-bundle counts, redactions. Returns a preview_token; publish " +
      "requires it, so the owner always sees a dry run first.",
    inputSchema: {
      type: "object",
      properties: { config: { type: "string" } },
      required: ["config"],
    },
  },
  {
    name: "publish",
    description:
      "Publish a share through the engine (walls, fail-closed guard, " +
      "staging then swap). Requires the preview_token from a dry_run " +
      "the owner approved; refuses if the share's scope changed since.",
    inputSchema: {
      type: "object",
      properties: {
        config: { type: "string" },
        preview_token: { type: "string" },
      },
      required: ["config", "preview_token"],
    },
  },
  {
    name: "refresh_due",
    description:
      "Republish approved shares older than their refresh cadence " +
      "(refresh_every in the share config, default daily). Runs " +
      "automatically when the server starts; call it to refresh now.",
    inputSchema: { type: "object", properties: {} },
  },
];

const json = (obj) => pyDumps(obj, { indent: 2, sortKeys: true });

// A missing required argument is named, with the tool: "dry_run requires
// argument 'config'", not a bare "'config'".
function need(name, args, key) {
  if (!hasKey(args, key)) throw new ToolError(`${name} requires argument ${pyRepr(key)}`);
  return args[key];
}

export async function dispatch(name, args) {
  try {
    if (args === null || typeof args !== "object" || Array.isArray(args)) {
      throw new TypeError("tool arguments must be an object");
    }
    if (name === "status") {
      return json(engineOps.status(hasKey(args, "vault_path") ? args.vault_path : null));
    }
    if (name === "write_walls") {
      const brain = engineOps.loadBrain(null);
      return json(
        wallsWriter.writeWalls(brain.configs, {
          path_walls: args.path_walls ?? [],
          content_patterns: args.content_patterns ?? [],
          household_path_walls: args.household_path_walls ?? [],
          household_content_patterns: args.household_content_patterns ?? [],
        }),
      );
    }
    if (name === "write_share_config") {
      const brain = engineOps.loadBrain(null);
      return json(
        configs.writeShareConfig(
          brain.configs,
          need(name, args, "filename"),
          need(name, args, "yaml_text"),
          pyTruthy(args.amend),
        ),
      );
    }
    if (name === "dry_run") {
      return json(engineOps.runDry(null, need(name, args, "config")));
    }
    if (name === "publish") {
      return json(engineOps.runPublish(null, need(name, args, "config"), args.preview_token ?? null));
    }
    if (name === "refresh_due") {
      const results = await engineOps.refreshDue();
      const failures = results.filter((r) => "error" in r || (r.rc !== undefined && r.rc !== null && r.rc !== 0)).length;
      return json({ results, failures });
    }
    throw new ToolError(`unknown tool: ${name}`);
  } catch (e) {
    if (
      e instanceof engineOps.EngineOpsError ||
      e instanceof configs.ConfigWriteError ||
      e instanceof brainConfig.BrainConfigError ||
      e instanceof WallError ||
      e instanceof ValueError
    ) {
      throw new ToolError(e.message);
    }
    throw e;
  }
}
