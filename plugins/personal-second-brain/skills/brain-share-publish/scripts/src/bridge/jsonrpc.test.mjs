import test from "node:test";
import assert from "node:assert/strict";
import { PassThrough } from "node:stream";
import * as jsonrpc from "./jsonrpc.mjs";

const TOOLS = [{ name: "echo", description: "echoes", inputSchema: { type: "object" } }];

async function dispatch(name, args) {
  if (name === "echo") return JSON.stringify(args);
  if (name === "refuse") throw new jsonrpc.ToolError("refused politely");
  throw new Error("boom");
}

const rpc = (method, id = 1, params) => {
  const msg = { jsonrpc: "2.0", method };
  if (id !== null) msg.id = id;
  if (params !== undefined) msg.params = params;
  return msg;
};
const call = (msg) => jsonrpc.handleMessage(msg, TOOLS, dispatch, "brain-share", "1.6.0");

test("initialize", async () => {
  const out = await call(rpc("initialize", 1, { protocolVersion: "2025-06-18" }));
  assert.equal(out.result.serverInfo.name, "brain-share");
  assert.ok("tools" in out.result.capabilities);
  assert.equal(out.result.protocolVersion, "2025-06-18");
});

test("the initialized notification returns null", async () => {
  assert.equal(await call(rpc("notifications/initialized", null)), null);
});

test("tools/list", async () => {
  assert.equal((await call(rpc("tools/list"))).result.tools[0].name, "echo");
});

test("tools/call, happy path", async () => {
  const out = await call(rpc("tools/call", 1, { name: "echo", arguments: { a: 1 } }));
  assert.equal(out.result.isError, false);
  assert.deepEqual(JSON.parse(out.result.content[0].text), { a: 1 });
});

test("a tool error is soft", async () => {
  const out = await call(rpc("tools/call", 1, { name: "refuse", arguments: {} }));
  assert.equal(out.result.isError, true);
  assert.ok(out.result.content[0].text.includes("refused politely"));
});

test("an unexpected exception is soft, not fatal", async () => {
  const out = await call(rpc("tools/call", 1, { name: "kaboom", arguments: {} }));
  assert.equal(out.result.isError, true);
  assert.ok(out.result.content[0].text.startsWith("unexpected error in kaboom: Error("));
});

test("an unknown method", async () => {
  assert.equal((await call(rpc("nope"))).error.code, -32601);
});

test("a non-object message is a soft error", async () => {
  assert.equal((await call(5)).error.code, -32600);
  assert.equal((await call([1])).error.code, -32600);
  assert.equal((await call(null)).error.code, -32600);
});

test("non-object params is a soft error", async () => {
  assert.equal((await call(rpc("tools/call", 1, ["name", "echo"]))).error.code, -32602);
});

async function runServe(lines) {
  const input = new PassThrough();
  const chunks = [];
  const output = { write: (s) => chunks.push(s) };
  const done = jsonrpc.serve(input, output, TOOLS, dispatch, "brain-share", "1.6.0");
  input.end(lines.join("\n") + "\n");
  await done;
  return chunks.join("").split("\n").filter(Boolean).map((l) => JSON.parse(l));
}

test("serve: a round trip, and bad JSON is skipped", async () => {
  const out = await runServe([JSON.stringify(rpc("initialize", 1, {})), "not json at all", JSON.stringify(rpc("tools/list", 2))]);
  assert.equal(out.length, 2);
  assert.equal(out[1].id, 2);
});

test("serve: the stream survives adversarial lines", async () => {
  const out = await runServe([
    "5",
    JSON.stringify({ jsonrpc: "2.0", id: 3, method: "tools/call", params: ["not", "a", "dict"] }),
    JSON.stringify(rpc("tools/list", 4)),
  ]);
  assert.equal(out.at(-1).id, 4);
});

test("serve: replies are LF-framed, single-line, ASCII-only JSON", async () => {
  const input = new PassThrough();
  const chunks = [];
  const done = jsonrpc.serve(input, { write: (s) => chunks.push(s) }, TOOLS, dispatch, "brain-share", "é");
  input.end(JSON.stringify(rpc("initialize", 1, {})) + "\r\n");
  await done;
  const text = chunks.join("");
  assert.ok(text.endsWith("}\n"));
  assert.ok(!text.includes("\r"));
  assert.ok(text.includes('"version": "\\u00e9"'));
  assert.match(text, /^[\x00-\x7f]*$/);
});
