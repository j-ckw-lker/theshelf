// api/sync.js against a real local redis-server (the Lua scripts run for real), via a tiny stand-in for
// Upstash's REST endpoint. Skipped when redis-server isn't installed.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import net from "node:net";

const hasRedis = spawnSync("redis-server", ["--version"]).status === 0;
const PORT = 6390 + Math.floor(Math.random() * 500);
let server, sock, handler, pending = [], buf = Buffer.alloc(0);

// Minimal RESP client: one command in flight at a time, which is all the handler does.
const encode = (args) => Buffer.concat([Buffer.from(`*${args.length}\r\n`),
  ...args.map((a) => { const b = Buffer.from(String(a)); return Buffer.concat([Buffer.from(`$${b.length}\r\n`), b, Buffer.from("\r\n")]); })]);
function parseReply(b, i = 0) {
  const end = b.indexOf("\r\n", i); if (end < 0) return null;
  const type = String.fromCharCode(b[i]), line = b.toString("utf8", i + 1, end);
  if (type === "+") return [line, end + 2];
  if (type === "-") return [new Error(line), end + 2];
  if (type === ":") return [Number(line), end + 2];
  if (type === "$") { const n = Number(line); if (n < 0) return [null, end + 2]; if (b.length < end + 2 + n + 2) return null; return [b.toString("utf8", end + 2, end + 2 + n), end + 4 + n]; }
  if (type === "*") { const n = Number(line); if (n < 0) return [null, end + 2]; const out = []; let j = end + 2;
    for (let k = 0; k < n; k++) { const r = parseReply(b, j); if (!r) return null; out.push(r[0]); j = r[1]; } return [out, j]; }
  throw new Error("bad reply");
}
const cmd = (args) => new Promise((resolve) => { pending.push(resolve); sock.write(encode(args)); });
const realFetch = globalThis.fetch;

before(async () => {
  if (!hasRedis) return;
  server = spawn("redis-server", ["--port", String(PORT), "--save", "", "--appendonly", "no"], { stdio: "ignore" });
  for (let i = 0; i < 50 && !sock; i++) {
    await new Promise((r) => setTimeout(r, 100));
    sock = await new Promise((r) => { const s = net.connect(PORT, "127.0.0.1", () => r(s)); s.on("error", () => r(null)); });
  }
  sock.on("data", (d) => { buf = Buffer.concat([buf, d]); let r; while (buf.length && (r = parseReply(buf))) { buf = buf.subarray(r[1]); pending.shift()(r[0]); } });
  // Upstash REST: POST a JSON array, get { result } or { error }.
  globalThis.fetch = async (url, opts) => {
    const reply = await cmd(JSON.parse(opts.body));
    return Response.json(reply instanceof Error ? { error: reply.message } : { result: reply });
  };
  process.env.KV_REST_API_URL = "http://upstash.test"; process.env.KV_REST_API_TOKEN = "t";
  handler = (await import("../api/sync.js")).default;
});
after(() => { globalThis.fetch = realFetch; sock?.destroy(); server?.kill(); });

const PASS = "correct horse battery", ip = { "x-forwarded-for": "10.0.0.1" };
async function call(method, { pass = PASS, body, query = {} } = {}) {
  let status, json;
  const res = { setHeader() {}, status(s) { status = s; return this; }, json(j) { json = j; return this; } };
  await handler({ method, query, body, headers: { "x-shelf-pass": pass, ...ip }, socket: {} }, res);
  return { status, json };
}
const reset = () => cmd(["FLUSHALL"]);
const get = (k) => cmd(["GET", k]);

test("first passphrase claims an empty store with a salted scrypt hash", { skip: !hasRedis }, async () => {
  await reset();
  assert.equal((await call("GET")).status, 200);
  assert.match(await get("shelf:owner"), /^scrypt\$32768\$8\$1\$[0-9a-f]{32}\$[0-9a-f]{64}$/);
  assert.equal((await call("GET", { pass: "wrong passphrase" })).status, 403);
  assert.equal((await call("GET")).status, 200);
});

test("a legacy SHA-256 owner keeps working and is upgraded to scrypt in place", { skip: !hasRedis }, async () => {
  await reset();
  await cmd(["SET", "shelf:owner", createHash("sha256").update("theshelf:v1:" + PASS).digest("hex")]);
  await cmd(["SET", "shelf:data", JSON.stringify({ data: { userData: { a: 1 } }, version: 4, updatedAt: 1 })]);
  assert.equal((await call("GET", { pass: "wrong passphrase" })).status, 403, "wrong pass still refused before upgrade");
  assert.match(await get("shelf:owner"), /^[0-9a-f]{64}$/, "a wrong guess doesn't upgrade anything");
  const r = await call("GET");
  assert.equal(r.status, 200);
  assert.deepEqual(r.json.doc.data, { userData: { a: 1 } }, "existing data is still readable");
  assert.match(await get("shelf:owner"), /^scrypt\$/);
  assert.equal((await call("GET")).status, 200, "the same passphrase works against the new hash");
});

test("saves carry a lock; responses never include it", { skip: !hasRedis }, async () => {
  await reset();
  const s = await call("PUT", { body: { data: { x: 1 }, base: null } });
  assert.equal(s.status, 200);
  assert.equal(JSON.parse(await get("shelf:data")).lock, await get("shelf:owner"));
  assert.equal((await call("GET")).json.doc.lock, undefined);
  const day = (await call("GET", { query: { snapshots: "1" } })).json.snapshots[0].day;
  assert.equal((await call("GET", { query: { snapshot: day } })).json.doc.lock, undefined);
  assert.equal((await call("PUT", { body: { data: { x: 2 }, base: 99 } })).json.doc.lock, undefined, "409 copy is stripped too");
});

test("if shelf:owner vanishes, only the passphrase in the saved lock can reclaim it", { skip: !hasRedis }, async () => {
  await reset();
  await call("PUT", { body: { data: { x: 1 }, base: null } });
  const owner = await get("shelf:owner");
  await cmd(["DEL", "shelf:owner"]);
  assert.equal((await call("GET", { pass: "a stranger's guess" })).status, 403);
  assert.equal(await get("shelf:owner"), null, "a stranger doesn't claim it");
  const r = await call("GET");
  assert.equal(r.status, 200);
  assert.deepEqual(r.json.doc.data, { x: 1 });
  assert.equal(await get("shelf:owner"), owner, "ownership restored from the lock");

  await cmd(["DEL", "shelf:owner", "shelf:data", "shelf:data:prev"]);
  assert.equal((await call("GET", { pass: "a stranger's guess" })).status, 403, "a snapshot's lock still guards the store");
});

test("if shelf:owner vanishes and only pre-lock copies exist, nobody can claim", { skip: !hasRedis }, async () => {
  await reset();
  await cmd(["SET", "shelf:data", JSON.stringify({ data: { x: 1 }, version: 3, updatedAt: 1 })]);
  assert.equal((await call("GET", { pass: "a stranger's guess" })).status, 503);
  assert.equal((await call("GET")).status, 503);
  assert.equal(await get("shelf:owner"), null);
});

test("version check is atomic: of two saves on the same base, exactly one wins", { skip: !hasRedis }, async () => {
  await reset();
  await call("PUT", { body: { data: { n: 0 }, base: null } });
  const results = await Promise.all([1, 2, 3].map((n) => call("PUT", { body: { data: { n }, base: 1 } })));
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 409, 409]);
  const stored = JSON.parse(await get("shelf:data"));
  assert.equal(stored.version, 2);
  assert.equal(await get("shelf:ver"), "2");
  assert.deepEqual(results.find((r) => r.status === 409).json.doc.data, stored.data, "the loser gets the winner's copy to merge");
  assert.equal(JSON.parse(await get("shelf:data:prev")).data.n, 0, "previous copy kept");
});

test("stores from before shelf:ver (or with it behind) keep saving", { skip: !hasRedis }, async () => {
  await reset();
  await call("GET");
  await cmd(["SET", "shelf:data", JSON.stringify({ data: { x: 1 }, version: 7, updatedAt: 1 })]);
  assert.equal((await call("PUT", { body: { data: { x: 2 }, base: 7 } })).status, 200, "no shelf:ver yet");
  await cmd(["SET", "shelf:ver", "3"]);
  assert.equal((await call("PUT", { body: { data: { x: 3 }, base: 8 } })).status, 200, "shelf:ver behind the document");
  assert.equal((await call("PUT", { body: { data: { x: 4 }, base: 8 } })).status, 409, "stale base still refused");
  await cmd(["DEL", "shelf:data"]);
  assert.equal((await call("PUT", { body: { data: { x: 5 }, base: null } })).status, 200, "document gone but shelf:ver left over");
});
