// Vercel serverless function: keeps one copy of The Shelf's personal data (tags, copies, watches,
// posters, double features…) so it survives a reinstall or a new phone.
//
// Storage: Upstash Redis, connected in Vercel → Project → Storage. The integration sets
// KV_REST_API_URL / KV_REST_API_TOKEN (or UPSTASH_REDIS_REST_URL / _TOKEN); either pair works.
//
// Access: a passphrase sent in the x-shelf-pass header. The first passphrase ever used claims the
// store; after that only the same passphrase can read or write. Only a salted hash is stored.
// Wrong guesses are counted per network address: 8 misses in 15 minutes locks that address out for the rest of the window.
// They're also counted across every address: 30 misses in an hour locks sync for everyone until the hour is up, so
// rotating addresses doesn't buy unlimited guesses. (A flood of bad guesses can pause sync for an hour; data stays safe.)
//
// Snapshots: every save also writes that day's copy (shelf:snap:YYYY-MM-DD, expires after 8 days), so the last
// 7 days can be restored from Backup & sync. GET ?snapshots=1 lists them; GET ?snapshot=YYYY-MM-DD returns one.

import { createHash } from "node:crypto";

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

const hashOf = (pass) => createHash("sha256").update("theshelf:v1:" + pass).digest("hex");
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
    const hash = hashOf(pass);
    let owner = await redis(["GET", "shelf:owner"]);
    if (!owner) {
      await redis(["SET", "shelf:owner", hash, "NX"]);
      owner = await redis(["GET", "shelf:owner"]);
    }
    if (owner !== hash) {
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
      return raw ? res.status(200).json({ doc: JSON.parse(raw) }) : res.status(404).json({ error: "No copy for that day." });
    }

    const raw = await redis(["GET", "shelf:data"]);
    const current = raw ? JSON.parse(raw) : null;

    if (req.method === "GET") return res.status(200).json({ doc: current });

    if (req.method === "PUT") {
      const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
      if (!body.data || typeof body.data !== "object") return res.status(400).json({ error: "Nothing to save." });
      // Someone else (another device) saved since this one last synced: send theirs back to merge.
      if (current && body.base !== current.version) return res.status(409).json({ error: "Changed elsewhere.", doc: current });
      const next = { data: body.data, version: (current?.version || 0) + 1, updatedAt: Date.now(), device: String(body.device || "").slice(0, 40) };
      const json = JSON.stringify(next);
      if (json.length > 900_000) return res.status(413).json({ error: "Your data is too large to sync (over 900 KB)." });
      await redis(["SET", "shelf:data", json]);
      // Keep the previous copy too, in case a bad save needs undoing, plus today's copy for the 7-day history.
      if (raw) await redis(["SET", "shelf:data:prev", raw]);
      await redis(["SET", "shelf:snap:" + dayOf(next.updatedAt), json, "EX", SNAP_TTL]);
      return res.status(200).json({ version: next.version, updatedAt: next.updatedAt });
    }

    res.setHeader("Allow", "GET, PUT");
    return res.status(405).json({ error: "Use GET or PUT." });
  } catch (e) {
    return res.status(502).json({ error: e.message || "Sync storage didn't respond." });
  }
}
