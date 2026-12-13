// Newline-delimited JSON-RPC 2.0 over stdio: the MCP stdio transport.
//
// Only the slice of MCP this server needs (initialize, tools/list,
// tools/call). A tool refusal (ToolError) and an unexpected exception both
// come back as isError results, never as a dead server: the transport must
// outlive any tool's bad day.

import readline from "node:readline";
import { pyDumps, pyTruthy } from "../pycompat.mjs";

export const PROTOCOL_VERSION = "2025-06-18";

/** A tool refusing with a message meant for the owner's eyes. */
export class ToolError extends Error {}

const isPlainObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const response = (id, result) => ({ jsonrpc: "2.0", id, result });
const error = (id, code, message) => ({ jsonrpc: "2.0", id, error: { code, message } });

export async function handleMessage(msg, tools, dispatch, serverName, serverVersion) {
  if (!isPlainObject(msg)) return error(null, -32600, "request must be a JSON object");
  const method = msg.method ?? null;
  const mid = msg.id ?? null;
  if (method === "initialize") {
    return response(mid, {
      protocolVersion: PROTOCOL_VERSION,
      capabilities: { tools: {} },
      serverInfo: { name: serverName, version: serverVersion },
    });
  }
  if (mid === null) return null; // notifications need no reply
  if (method === "tools/list") return response(mid, { tools });
  if (method === "tools/call") {
    const params = pyTruthy(msg.params) ? msg.params : {};
    if (!isPlainObject(params)) return error(mid, -32602, "params must be an object");
    const name = params.name;
    const args = pyTruthy(params.arguments) ? params.arguments : {};
    let text;
    let isError;
    try {
      text = await dispatch(name, args);
      isError = false;
    } catch (e) {
      if (e instanceof ToolError) {
        text = e.message;
      } else {
        text = `unexpected error in ${name}: ${e?.constructor?.name ?? "Error"}(${JSON.stringify(e?.message ?? String(e))})`;
      }
      isError = true;
    }
    return response(mid, { content: [{ type: "text", text }], isError });
  }
  return error(mid, -32601, `method not found: ${method}`);
}

/** Serve until `input` ends. `input` is a readable stream, `output` anything
 *  with write(). */
export async function serve(input, output, tools, dispatch, serverName, serverVersion) {
  const rl = readline.createInterface({ input, crlfDelay: Infinity });
  for await (const raw of rl) {
    const line = raw.trim();
    if (!line) continue;
    let msg;
    try {
      msg = JSON.parse(line);
    } catch {
      continue; // a malformed line must not kill the server
    }
    const out = await handleMessage(msg, tools, dispatch, serverName, serverVersion);
    if (out !== null) output.write(pyDumps(out) + "\n");
  }
}
