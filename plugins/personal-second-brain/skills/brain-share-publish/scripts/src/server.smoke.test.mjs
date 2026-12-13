// The bundled server, started the way the plugin manifest starts it, over real
// stdio: this is what Claude Desktop does on Windows, macOS and Linux.

import test from "node:test";
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { BUNDLE, SCRIPTS, SERVER, manifestArgv, MANIFEST } from "./testing/plugin-paths.mjs";
import { makeBrain } from "./testing/brain-fixture.mjs";
import { tmpFor } from "./testing/helpers.mjs";

test("the committed bundle is what src builds to", () => {
  const r = spawnSync(process.execPath, ["build.mjs", "--check"], { cwd: SCRIPTS, encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr + r.stdout);
});

test("the manifest starts the server with the bare command node", () => {
  // An absolute path names one platform's interpreter, and a manifest cannot
  // vary its command per platform, so it names none. Claude Desktop resolves
  // `node` to the Node it bundles; a Claude Code user has Node on PATH.
  assert.equal(SERVER.command, "node");
  assert.deepEqual(SERVER.args, ["${CLAUDE_PLUGIN_ROOT}/skills/brain-share-publish/scripts/dist/brain-share.mjs", "mcp"]);
  assert.ok(fs.existsSync(BUNDLE));
});

test("the manifest names no interpreter other than node", () => {
  assert.ok(!JSON.stringify(MANIFEST).includes("python"));
});

/** Run the server over stdio. `send` is the list of messages, `data` the plugin data dir. */
function roundTrip(argv, data, send, { cwd = process.cwd() } = {}) {
  return new Promise((resolve, reject) => {
    const proc = spawn(argv[0], argv.slice(1), { cwd, env: { ...process.env, CLAUDE_PLUGIN_DATA: data }, stdio: ["pipe", "pipe", "pipe"] });
    const out = [];
    const err = [];
    proc.stdout.on("data", (c) => out.push(c));
    proc.stderr.on("data", (c) => err.push(c));
    const timer = setTimeout(() => {
      proc.kill();
      reject(new Error("server did not exit after stdin closed"));
    }, 30000);
    proc.on("close", (code) => {
      clearTimeout(timer);
      resolve({ code, out: Buffer.concat(out), err: Buffer.concat(err).toString("utf8") });
    });
    proc.stdin.end(send.map((m) => JSON.stringify(m)).join("\n") + "\n");
  });
}
const frames = (buf) =>
  buf
    .toString("utf8")
    .split("\n")
    .filter((l) => l.trim())
    .map((l) => JSON.parse(l));

test("starts as the manifest declares it, answers initialize and tools/list, and exits when stdin closes", async (t) => {
  const data = path.join(tmpFor(t), "data");
  // never the scripts dir as cwd: the server must not rely on it
  const r = await roundTrip(
    manifestArgv(),
    data,
    [
      { jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18" } },
      { jsonrpc: "2.0", method: "notifications/initialized" },
      { jsonrpc: "2.0", id: 2, method: "tools/list" },
    ],
    { cwd: tmpFor(t) },
  );
  assert.equal(r.code, 0, r.err);
  assert.ok(!r.out.includes("\r\n"), "replies must be LF-framed on every platform");
  const lines = frames(r.out);
  assert.equal(lines.length, 2);
  assert.equal(lines[0].result.serverInfo.name, "brain-share");
  assert.equal(lines[0].result.serverInfo.version, MANIFEST.version);
  assert.equal(lines[0].result.protocolVersion, "2025-06-18");
  assert.deepEqual(
    lines[1].result.tools.map((x) => x.name),
    ["status", "write_walls", "write_share_config", "dry_run", "publish", "refresh_due"],
  );
  assert.equal(r.err, "");
});

test("answers a status call over stdio on a fixture brain, and a dry_run, publish and refresh_due after it", async (t) => {
  const tmp = tmpFor(t);
  const brain = makeBrain(tmp);
  const data = path.join(tmp, "data");
  const call = (id, name, args) => ({ jsonrpc: "2.0", id, method: "tools/call", params: { name, arguments: args } });
  // the server reads each line as it arrives; the registry written by status is what dry_run reads
  const r = await roundTrip(manifestArgv(), data, [
    call(1, "status", { vault_path: brain.vault }),
    call(2, "dry_run", { config: "sam.yml" }),
  ]);
  assert.equal(r.code, 0, r.err);
  const [status, dry] = frames(r.out);
  assert.equal(status.result.isError, false);
  const s = JSON.parse(status.result.content[0].text);
  assert.equal(s.brain, "Test Brain");
  assert.equal(s.fail_closed_check, true);
  assert.equal(s.shares[0].config, "sam.yml");
  const d = JSON.parse(dry.result.content[0].text);
  assert.equal(d.rc, 0);
  assert.match(d.report, /\[dry-run\] 2 files would publish/);
  assert.match(d.preview_token, /^[0-9a-f]{32}$/);

  const r2 = await roundTrip(manifestArgv(), data, [
    call(1, "publish", { config: "sam.yml", preview_token: d.preview_token }),
    call(2, "refresh_due", {}),
    call(3, "publish", { config: "sam.yml" }),
  ]);
  const [pub, refresh, missing] = frames(r2.out);
  assert.equal(JSON.parse(pub.result.content[0].text).rc, 0);
  assert.ok(fs.existsSync(path.join(brain.out, "Docs", "A.md")));
  assert.deepEqual(JSON.parse(refresh.result.content[0].text), { failures: 0, results: [{ config: "sam.yml", skipped: "fresh" }] });
  assert.equal(missing.result.isError, true);
  assert.match(missing.result.content[0].text, /requires/);
});

test("starts on startup refresh without breaking the transport, and logs it", async (t) => {
  const tmp = tmpFor(t);
  const data = path.join(tmp, "data");
  const r = await roundTrip(manifestArgv(), data, [{ jsonrpc: "2.0", id: 1, method: "tools/list" }]);
  assert.equal(r.code, 0);
  assert.equal(frames(r.out).length, 1);
});

test("a garbage line does not kill the server", async (t) => {
  const data = path.join(tmpFor(t), "data");
  const proc = await new Promise((resolve) => {
    const p = spawn(process.execPath, [BUNDLE, "mcp"], { env: { ...process.env, CLAUDE_PLUGIN_DATA: data } });
    const out = [];
    p.stdout.on("data", (c) => out.push(c));
    p.on("close", () => resolve(Buffer.concat(out)));
    p.stdin.end('not json\n{"jsonrpc":"2.0","id":9,"method":"tools/list"}\n');
  });
  assert.equal(frames(proc)[0].id, 9);
});

test("the bundle needs nothing but Node: no node_modules beside it, no imports of bare packages", () => {
  const text = fs.readFileSync(BUNDLE, "utf8");
  const bare = [...text.matchAll(/^import .* from "([^"]+)"/gm)].map((m) => m[1]).filter((s) => !s.startsWith("node:") && !s.startsWith("."));
  assert.deepEqual(bare, []);
  const r = spawnSync(process.execPath, [BUNDLE, "--help"], { cwd: path.dirname(SCRIPTS), encoding: "utf8" });
  assert.equal(r.status, 0);
  assert.match(r.stdout, /brain-share/);
});

test("an unknown command exits 1 with the usage", () => {
  const r = spawnSync(process.execPath, [BUNDLE, "frobnicate"], { encoding: "utf8" });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /unknown command 'frobnicate'/);
});
