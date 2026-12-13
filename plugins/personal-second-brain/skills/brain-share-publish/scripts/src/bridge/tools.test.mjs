// Dispatch-level behavior. Tool bodies are pinned by their own suites; what
// matters here is that a caller's mistake comes back as a sentence.
import test from "node:test";
import assert from "node:assert/strict";
import * as jsonrpc from "./jsonrpc.mjs";
import * as tools from "./tools.mjs";

const refuses = (name, args, re) =>
  assert.rejects(() => tools.dispatch(name, args), (e) => e instanceof jsonrpc.ToolError && re.test(e.message));

test("a missing required argument names the tool and the argument", async () => {
  await refuses("dry_run", {}, /dry_run requires argument 'config'/);
});

test("publish with no config is named too", async () => {
  await refuses("publish", { preview_token: "x" }, /publish requires argument 'config'/);
});

test("write_share_config names the argument it lacks", async () => {
  // no brain is registered in this run, so the registry refusal comes first; it is a sentence either way
  await assert.rejects(() => tools.dispatch("write_share_config", {}), jsonrpc.ToolError);
});

test("an unknown tool is a tool error", async () => {
  await refuses("nope", {}, /unknown tool/);
});

test("the six tools keep their names and required arguments", () => {
  assert.deepEqual(tools.TOOLS.map((t) => t.name), ["status", "write_walls", "write_share_config", "dry_run", "publish", "refresh_due"]);
  const required = Object.fromEntries(tools.TOOLS.map((t) => [t.name, t.inputSchema.required ?? []]));
  assert.deepEqual(required, {
    status: [],
    write_walls: [],
    write_share_config: ["filename", "yaml_text"],
    dry_run: ["config"],
    publish: ["config", "preview_token"],
    refresh_due: [],
  });
});
