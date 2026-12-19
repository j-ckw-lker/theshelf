// Vercel serverless function: keeps one copy of The Shelf's personal data (tags, copies, watches,
// posters, double features…) so it survives a reinstall or a new phone.
//
// Storage: Upstash Redis, connected in Vercel → Project → Storage. The integration sets
// KV_REST_API_URL / KV_REST_API_TOKEN (or UPSTASH_REDIS_REST_URL / _TOKEN); either pair works.
//
// Access: a passphrase sent in the x-shelf-pass header. The first passphrase ever used claims an empty
// store; after that only the same passphrase can read or write. Only a salted scrypt hash is stored
// (shelf:owner, and a copy inside each saved document as `lock`, so the store can't be re-claimed by a
// stranger if shelf:owner alone goes missing). Old SHA-256 owner hashes are upgraded on the next good request.
// Wrong guesses are counted per network address: 8 misses in 15 minutes locks that address out for the rest of the window.
// They're also counted across every address: 30 misses in an hour locks sync for everyone until the hour is up, so
// rotating addresses doesn't buy unlimited guesses. (A flood of bad guesses can pause sync for an hour; data stays safe.)
//
// Snapshots: every save also writes that day's copy (shelf:snap:YYYY-MM-DD, expires after 8 days), so the last
// 7 days can be restored from Backup & sync. GET ?snapshots=1 lists them; GET ?snapshot=YYYY-MM-DD returns one.

import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const URL_ = (process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || "").trim();
const TOKEN = (process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || "").trim();

async function redis(cmd) {
  const r = await fetch(URL_, {
    method: "POST",
    headers: { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify(cmd),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) throw new Error(j.error || `Storage error (${r.status})`);
  return j.result;
}

// Owner records: "scrypt$N$r$p$salt$hash" (hex), or the legacy "theshelf:v1:" SHA-256 hex (no per-store salt).
const SCRYPT = { N: 32768, r: 8, p: 1 };
const scryptHex = async (pass, salt, { N, r, p }) =>
  (await promisify(scrypt)(pass, Buffer.from(salt, "hex"), 32, { N, r, p, maxmem: 256 * N * r })).toString("hex");
const newRecord = async (pass) => {
  const salt = randomBytes(16).toString("hex");
  return ["scrypt", SCRYPT.N, SCRYPT.r, SCRYPT.p, salt, await scryptHex(pass, salt, SCRYPT)].join("$");
};
const sameHex = (a, b) => a.length === b.length && timingSafeEqual(Buffer.from(a, "hex"), Buffer.from(b, "hex"));
async function passMatches(pass, record) {
  if (typeof record !== "string") return false;
  const [kind, N, r, p, salt, hash] = record.split("$");
  if (kind === "scrypt") return sameHex(await scryptHex(pass, salt, { N: +N, r: +r, p: +p }), hash);
  return /^[0-9a-f]{64}$/.test(record) && sameHex(createHash("sha256").update("theshelf:v1:" + pass).digest("hex"), record);
}
const isLegacy = (record) => !record.startsWith("scrypt$");

// Atomic scripts (Upstash runs Lua). SET_IF swaps a key only if it still holds the expected value.
// SAVE writes a document only if shelf:ver still holds the version this save was based on, so two saves at
// the same instant can't both pass the check and lose one; it also keeps the previous copy and today's snapshot.
const SET_IF = `if (redis.call('GET', KEYS[1]) or '') == ARGV[1] then redis.call('SET', KEYS[1], ARGV[2]) return 1 end return 0`;
const SAVE = `local ver = redis.call('EXISTS', KEYS[2]) == 1 and (redis.call('GET', KEYS[1]) or '') or ''
if ver ~= ARGV[1] then return 0 end
local prev = redis.call('GET', KEYS[2])
redis.call('SET', KEYS[1], ARGV[2])
redis.call('SET', KEYS[2], ARGV[3])
if prev then redis.call('SET', KEYS[3], prev) end
redis.call('SET', KEYS[4], ARGV[3], 'EX', ARGV[4])
return 1`;
const parse = (raw) => { try { return raw ? JSON.parse(raw) : null; } catch { return null; } };
const pub = (doc) => { if (!doc) return null; const { lock, ...rest } = doc; return rest; }; // never send the hash out

// shelf:owner is missing. If any saved copy exists, only the passphrase in its lock may restore ownership;
// copies saved before locks existed can't vouch for anyone, so refuse rather than hand the data to whoever asks.
async function ownerFromCopies() {
  const snaps = ((await redis(["KEYS", "shelf:snap:*"])) || []).sort().reverse();
  let found = false;
  for (const key of ["shelf:data", "shelf:data:prev", ...snaps]) {
    const doc = parse(await redis(["GET", key]));
    if (!doc) continue;
    found = true;
    if (doc.lock) return { found, lock: doc.lock };
  }
  return { found, lock: null };
}
const MAX_MISSES = 8, MISS_WINDOW = 900, MAX_ALL_MISSES = 30, ALL_WINDOW = 3600, ALL_KEY = "shelf:miss:all", SNAP_TTL = 8 * 86400;
const ipOf = (req) => String(req.headers["x-forwarded-for"] || req.socket?.remoteAddress || "?").split(",")[0].trim().slice(0, 64);
const dayOf = (ms) => new Date(ms - 6 * 3600e3).toISOString().slice(0, 10); // Central-ish day, so a late-night save lands on the right date

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (!URL_ || !TOKEN) return res.status(503).json({ error: "Sync storage isn't connected yet. In Vercel, add an Upstash Redis database to this project." });

  const pass = String(req.headers["x-shelf-pass"] || "");
  if (pass.length < 8) return res.status(401).json({ error: "Enter a passphrase of at least 8 characters." });

  try {
    const missKey = "shelf:miss:" + ipOf(req);
    if (Number(await redis(["GET", missKey])) >= MAX_MISSES) return res.status(429).json({ error: "Too many wrong passphrases. Try again in 15 minutes." });
    if (Number(await redis(["GET", ALL_KEY])) >= MAX_ALL_MISSES) return res.status(429).json({ error: "Too many wrong passphrases lately. Sync is paused for up to an hour." });
    let owner = await redis(["GET", "shelf:owner"]), ok = false;
    if (owner) ok = await passMatches(pass, owner);
    else {
      const { found, lock } = await ownerFromCopies();
      if (found && !lock) return res.status(503).json({ error: "Sync's lock record is missing and the saved copy is too old to check your passphrase against. Your data is untouched; shelf:owner needs restoring in Upstash." });
      ok = found ? await passMatches(pass, lock) : true;
      if (ok) {
        await redis(["SET", "shelf:owner", found ? lock : await newRecord(pass), "NX"]);
        const winner = await redis(["GET", "shelf:owner"]);
        ok = winner === lock || await passMatches(pass, winner); // someone else claimed it in the same instant
        owner = winner;
      }
    }
    if (ok && isLegacy(owner)) {
      const upgraded = await newRecord(pass);
      if (await redis(["EVAL", SET_IF, 1, "shelf:owner", owner, upgraded])) owner = upgraded;
    }
    if (!ok) {
      const n = await redis(["INCR", missKey]);
      if (n === 1) await redis(["EXPIRE", missKey, MISS_WINDOW]);
      const all = await redis(["INCR", ALL_KEY]);
      if (all === 1) await redis(["EXPIRE", ALL_KEY, ALL_WINDOW]);
      return res.status(403).json({ error: "That passphrase doesn't match the one this Shelf was set up with." });
    }

    if (req.method === "GET" && req.query?.snapshots) {
      const keys = (await redis(["KEYS", "shelf:snap:*"])) || [];
      const list = await Promise.all(keys.map(async (k) => {
        const raw = await redis(["GET", k]);
        try { const d = JSON.parse(raw); return { day: k.slice(11), version: d.version, updatedAt: d.updatedAt, size: raw.length }; } catch { return null; }
      }));
      return res.status(200).json({ snapshots: list.filter(Boolean).sort((a, b) => b.day.localeCompare(a.day)) });
    }
    if (req.method === "GET" && req.query?.snapshot) {
      const day = String(req.query.snapshot);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return res.status(400).json({ error: "Pick a day." });
      const raw = await redis(["GET", "shelf:snap:" + day]);
      return raw ? res.status(200).json({ doc: pub(JSON.parse(raw)) }) : res.status(404).json({ error: "No copy for that day." });
    }

    const ver = (await redis(["GET", "shelf:ver"])) || "";   // read before the document: see the PUT below
    const raw = await redis(["GET", "shelf:data"]);
    const current = raw ? JSON.parse(raw) : null;

    if (req.method === "GET") return res.status(200).json({ doc: pub(current) });

    if (req.method === "PUT") {
      const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
      if (!body.data || typeof body.data !== "object") return res.status(400).json({ error: "Nothing to save." });
      // Someone else (another device) saved since this one last synced: send theirs back to merge.
      const changed = async () => res.status(409).json({ error: "Changed elsewhere.", doc: pub(parse(await redis(["GET", "shelf:data"]))) });
      if (current && body.base !== current.version) return changed();
      const next = { data: body.data, version: (current?.version || 0) + 1, updatedAt: Date.now(), device: String(body.device || "").slice(0, 40), lock: owner };
      const json = JSON.stringify(next);
      if (json.length > 900_000) return res.status(413).json({ error: "Your data is too large to sync (over 900 KB)." });
      const base = current ? String(current.version) : "";
      // shelf:ver missing (stores from before it existed) or behind the document: bring it level. It was read
      // before the document, so if another save landed in between, shelf:ver has already moved and this no-ops.
      if (current && ver !== base) await redis(["EVAL", SET_IF, 1, "shelf:ver", ver, base]);
      // Keep the previous copy too, in case a bad save needs undoing, plus today's copy for the 7-day history.
      const saved = await redis(["EVAL", SAVE, 4, "shelf:ver", "shelf:data", "shelf:data:prev", "shelf:snap:" + dayOf(next.updatedAt),
        base, String(next.version), json, SNAP_TTL]);
      if (!saved) return changed();
      return res.status(200).json({ version: next.version, updatedAt: next.updatedAt });
    }

    res.setHeader("Allow", "GET, PUT");
    return res.status(405).json({ error: "Use GET or PUT." });
  } catch (e) {
    return res.status(502).json({ error: e.message || "Sync storage didn't respond." });
  }
}
