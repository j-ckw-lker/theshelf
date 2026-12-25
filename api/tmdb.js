// Vercel serverless function: a narrow proxy to TMDB so the API key never ships to the browser.
// Set TMDB_API_KEY in Vercel → Project → Settings → Environment Variables.
import { hasTmdbKey, tmdbFetch } from "./_lib/tmdb.js";

const ALLOWED = [
  /^\/search\/(movie|tv)$/,
  /^\/(movie|tv)\/\d+$/,
  /^\/tv\/\d+\/season\/\d+$/, // a miniseries' episode runtimes (year in review hours)
  /^\/(movie|tv)\/\d+\/images$/,
  /^\/movie\/\d+\/videos$/,
  /^\/movie\/\d+\/(recommendations|similar)$/,
  /^\/person\/\d+$/,
  // Streaming: where a film is playing, the list of services, and "films like this that are streaming" searches.
  /^\/movie\/\d+\/watch\/providers$/,
  /^\/watch\/providers\/movie$/,
  /^\/discover\/movie$/,
];
const PASS_PARAMS = [
  "query", "year", "include_image_language", "language", "page", "append_to_response",
  "watch_region", "with_watch_providers", "with_watch_monetization_types", "with_crew", "with_cast", "with_keywords", "with_genres",
  "sort_by", "vote_count.gte", "with_runtime.gte", "primary_release_date.lte", "include_adult",
];
// What's streaming changes week to week; credits and posters barely change.
const FAST = /^\/(movie\/\d+\/watch\/providers|watch\/providers\/movie|discover\/movie)$/;

export default async function handler(req, res) {
  if (!hasTmdbKey()) return res.status(500).json({ error: "TMDB_API_KEY isn't set in Vercel yet." });

  const path = String(req.query.path || "");
  if (!ALLOWED.some((re) => re.test(path))) return res.status(400).json({ error: "Unsupported TMDB path." });

  const params = Object.fromEntries(PASS_PARAMS.filter((p) => req.query[p]).map((p) => [p, String(req.query[p])]));

  try {
    const r = await tmdbFetch(path, params);
    const body = await r.text();
    // Poster lists barely change; let Vercel's edge cache absorb repeat requests. Streaming lookups go stale fast.
    if (r.ok) res.setHeader("Cache-Control", FAST.test(path) ? "public, s-maxage=21600, stale-while-revalidate=43200" : "public, s-maxage=86400, stale-while-revalidate=604800");
    res.setHeader("Content-Type", "application/json");
    return res.status(r.status).send(body);
  } catch {
    return res.status(502).json({ error: "Couldn't reach TMDB." });
  }
}
