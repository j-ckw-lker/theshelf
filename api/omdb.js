// Vercel serverless function: critic scores for a film (IMDb rating, Metascore, Rotten Tomatoes critics %).
// Set OMDB_API_KEY in Vercel → Project → Settings → Environment Variables (free key from omdbapi.com).
// The app asks by TMDB id; this looks up the IMDb id on TMDB (server-side, with TMDB_API_KEY), then asks OMDb.
// Until OMDB_API_KEY exists it answers 503 and the app simply hides scores.

const tmdbKey = () => (process.env.TMDB_API_KEY || process.env.TMDB || "").trim();

async function imdbIdFor(tmdbId) {
  const key = tmdbKey();
  if (!key) throw new Error("TMDB_API_KEY isn't set.");
  const url = new URL(`https://api.themoviedb.org/3/movie/${tmdbId}/external_ids`);
  const headers = { accept: "application/json" };
  if (key.length > 40) headers.authorization = "Bearer " + key; else url.searchParams.set("api_key", key);
  const r = await fetch(url, { headers });
  if (!r.ok) throw new Error("Couldn't reach TMDB for the IMDb id.");
  const j = await r.json().catch(() => null);
  if (!j || typeof j !== "object") throw new Error("TMDB returned an invalid IMDb id response.");
  return j.imdb_id || null;
}

const num = (s) => { const n = parseFloat(String(s || "").replace(/[^0-9.]/g, "")); return Number.isFinite(n) ? n : null; };

// Only answer this app's own pages: stops other sites and casual scripts spending the daily lookup quota.
// (Browsers send Sec-Fetch-Site on every request; older ones fall back to Origin/Referer.) Not a lock: a determined
// script can fake these headers. Edge-cached answers are served without reaching this check, which is fine.
const fromThisSite = (req) => {
  const site = req.headers["sec-fetch-site"];
  if (site) return site === "same-origin";
  const src = req.headers.origin || req.headers.referer || "";
  try { return !!src && new URL(src).host === req.headers.host; } catch { return false; }
};

export default async function handler(req, res) {
  if (!fromThisSite(req)) return res.status(403).json({ error: "Only The Shelf can use this." });
  const key = (process.env.OMDB_API_KEY || "").trim();
  if (!key) return res.status(503).json({ error: "OMDB_API_KEY isn't set in Vercel yet." });
  const tmdb = String(req.query.tmdb || "");
  if (!/^\d+$/.test(tmdb)) return res.status(400).json({ error: "Pass ?tmdb=<id>." });
  try {
    const imdb = await imdbIdFor(tmdb);
    if (!imdb) { res.setHeader("Cache-Control", "public, s-maxage=604800"); return res.status(200).json({ found: false }); }
    const r = await fetch(`https://www.omdbapi.com/?apikey=${encodeURIComponent(key)}&i=${encodeURIComponent(imdb)}`);
    if (!r.ok) return res.status(502).json({ error: "Couldn't reach OMDb." });
    const j = await r.json().catch(() => null);
    if (!j || !["True", "False"].includes(j.Response)) return res.status(502).json({ error: "OMDb returned an invalid response." });
    if (j.Response === "False") {
      // Bad key or daily limit: say so without caching; a missing film: cache the miss.
      if (/key|limit/i.test(j.Error || "")) return res.status(502).json({ error: j.Error });
      res.setHeader("Cache-Control", "public, s-maxage=604800");
      return res.status(200).json({ found: false, imdbId: imdb });
    }
    const rt = (j.Ratings || []).find((x) => x.Source === "Rotten Tomatoes");
    const out = { found: true, imdbId: imdb, imdb: num(j.imdbRating), meta: num(j.Metascore), rt: rt ? num(rt.Value) : null, votes: num(j.imdbVotes) };
    // Scores move slowly: let the edge cache hold them for a week.
    res.setHeader("Cache-Control", "public, s-maxage=604800, stale-while-revalidate=2592000");
    return res.status(200).json(out);
  } catch (e) {
    return res.status(502).json({ error: e.message || "Couldn't reach OMDb." });
  }
}
