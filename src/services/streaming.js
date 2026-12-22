// Streaming partners: films you don't own that pair well with a given film and are playing on a service right now.
//
// Candidates come from TMDB's discover search (same director, cinematographer, composer, stars, or a rare shared
// keyword), narrowed to what's streaming in your region on the services you picked. The pair scorer from pairs.js
// then ranks them the way it ranks films on your shelf, so the reasons read the same.
// Streaming availability is TMDB's watch-provider data, which comes from JustWatch.

import { readJSON, store, todayISO } from "../lib.js";
import { shapeTmdbMovie } from "./tmdb.js";
import { scorePair } from "../data/pairs.js";

export const REGION = "US";
// "Streaming" = a subscription service or free with ads. Rentals and purchases don't count.
const MONETIZATION = "flatrate|free|ads";
const KINDS = ["flatrate", "free", "ads"];
const KIND_LABEL = { flatrate: "", free: "free", ads: "free with ads" };
const DETAIL_CAP = 16; // candidates that get a full look (credits and keywords)
const SHOW_CAP = 8;    // pairs that come back
const MIN_SCORE = 2.5; // below this a pair is shared genre and little else
const STREAM_TTL = 12 * 36e5;
const PROVIDER_TTL = 14 * 864e5;

// Run async jobs a few at a time.
export async function pool(items, n, fn) {
  const out = new Array(items.length);
  let i = 0;
  const worker = async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k], k); } };
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, worker));
  return out;
}

// A TMDB movie shaped like a shelf film, enough for the pair scorer and the cards.
export function likeFromTmdb(d) {
  const s = shapeTmdbMovie(d);
  const year = (d.release_date || "").slice(0, 4);
  return {
    key: "tmdb:" + d.id, tmdb: d.id, name: d.title || d.original_title || "Untitled", year, yearNum: parseInt(year) || 0,
    runtime: s.runtime, genres: s.genres || [], directors: s.directors || [], dop: s.dop || [], music: s.music || [],
    cast: s.cast || [], keywords: s.keywords || [], countries: s.countries || [], collection: s.collection,
    posterPath: s.poster || null, tags: [],
  };
}

// One film as the anchor: shaped like a shelf film, plus the TMDB ids that discover searches are built from.
export async function loadAnchor(tmdb, id) {
  const d = await tmdb(`/movie/${id}`, { append_to_response: "credits,keywords", language: "en-US" });
  const crew = d.credits?.crew || [];
  const people = (...jobs) => [...new Set(crew.filter((c) => jobs.includes(c.job)).map((c) => c.id))];
  return {
    like: likeFromTmdb(d),
    ids: {
      directors: people("Director").slice(0, 2),
      dop: people("Director of Photography").slice(0, 1),
      music: people("Original Music Composer", "Music").slice(0, 1),
      cast: (d.credits?.cast || []).slice(0, 2).map((c) => c.id),
      keywords: (d.keywords?.keywords || []).map((k) => ({ id: k.id, name: k.name })),
      genres: (d.genres || []).map((g) => g.id),
    },
  };
}

// Which services a film streams on in your region, "free" and "with ads" kept apart, your own services first.
async function whereStreaming(tmdb, id, services) {
  const j = await tmdb(`/movie/${id}/watch/providers`);
  const r = j.results?.[REGION];
  if (!r) return null;
  const mine = new Set(services);
  const seen = new Set();
  const on = [];
  KINDS.forEach((kind) => (r[kind] || []).forEach((p) => {
    if (seen.has(p.provider_id)) return;
    seen.add(p.provider_id);
    on.push({ id: p.provider_id, name: p.provider_name, kind, mine: mine.has(p.provider_id) });
  }));
  if (!on.length) return null;
  // With services picked, only those count as "where": a pick that streams somewhere you don't subscribe is no pick.
  const usable = mine.size ? on.filter((p) => p.mine) : on;
  usable.sort((a, b) => KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind));
  return usable.length ? { on: usable, link: r.link || null } : null;
}

const cacheKey = (id, services) => id + "|" + services.slice().sort((a, b) => a - b).join(",");
// What's kept is what TMDB said, not what it means for you: films you own or have seen, and your taste, are applied when
// results are shown (stillStreaming, rankLike), so a cached answer never recommends last night's film.
const CACHE = "shelf-stream-v2";
const readCache = () => readJSON(CACHE, {});
function cachePut(key, value) {
  const c = readCache();
  const now = Date.now();
  Object.keys(c).forEach((k) => { if (now - c[k].at > STREAM_TTL) delete c[k]; }); // keep it small
  c[key] = { at: now, ...value };
  store.set(CACHE, JSON.stringify(c));
}

// What's already on this device for a film and service list, or null. Lets a screen show finished results without a fetch.
export function peekStreaming(anchorId, services = []) {
  const hit = readCache()[cacheKey(anchorId, services)];
  return hit && Date.now() - hit.at < STREAM_TTL ? { anchor: hit.anchor, items: hit.items } : null;
}

// Best streaming partners for one film. `owned` is the set of TMDB ids already on your shelf; those never come back
// (the shelf's own partners cover them). Show the items through stillStreaming. Resolves to [{ key, a, b, score, reasons, stream: {on, link}, ext: true }].
export async function streamingPartners({ tmdb, ix, anchorId, owned = new Set(), services = [], fresh = false }) {
  const ck = cacheKey(anchorId, services);
  if (!fresh) {
    const hit = readCache()[ck];
    if (hit && Date.now() - hit.at < STREAM_TTL) return { anchor: hit.anchor, items: hit.items };
  }
  const { like: anchor, ids } = await loadAnchor(tmdb, anchorId);

  const base = {
    watch_region: REGION, with_watch_monetization_types: MONETIZATION, sort_by: "vote_count.desc", "vote_count.gte": 40,
    "with_runtime.gte": 60, include_adult: "false", language: "en-US", "primary_release_date.lte": todayISO(),
  };
  if (services.length) base.with_watch_providers = services.join("|");

  // The three rarest keywords on the shelf's measure, each its own search so one vague keyword can't drown the rest.
  const kws = ids.keywords
    .map((k) => ({ ...k, w: ix.idfExt(k.name) }))
    .filter((k) => k.w > 0).sort((a, b) => b.w - a.w).slice(0, 3);
  const searches = [
    ...ids.directors.map((id) => ({ with_crew: id })),
    ...ids.dop.map((id) => ({ with_crew: id })),
    ...ids.music.map((id) => ({ with_crew: id })),
    ...(ids.cast.length ? [{ with_cast: ids.cast.join("|") }] : []),
    ...kws.map((k) => ({ with_keywords: k.id })),
  ];
  const found = await Promise.all(searches.map((s) => tmdb("/discover/movie", { ...base, ...s }).then((j) => j.results || []).catch(() => null)));
  if (searches.length && found.every((r) => r === null)) throw new Error("Couldn't reach TMDB.");

  // One entry per film; a film that turns up in several searches has more going for it.
  const cands = new Map();
  found.forEach((list) => (list || []).forEach((m) => {
    if (m.id === anchorId || owned.has(m.id)) return;
    const c = cands.get(m.id) || { id: m.id, hits: 0, votes: m.vote_count || 0 };
    c.hits++;
    cands.set(m.id, c);
  }));
  const top = [...cands.values()].sort((a, b) => b.hits - a.hits || b.votes - a.votes).slice(0, DETAIL_CAP);

  const looked = await pool(top, 6, (c) => tmdb(`/movie/${c.id}`, { append_to_response: "credits,keywords", language: "en-US" }).then(likeFromTmdb).catch(() => null));
  const scored = looked.filter(Boolean)
    .map((film) => ({ film, p: scorePair(ix, anchor, film, "build") }))
    .filter((x) => x.p && x.p.score >= MIN_SCORE)
    .sort((x, y) => y.p.score - x.p.score)
    .slice(0, SHOW_CAP);

  // Confirm where each one plays, and drop any that don't actually stream on your services.
  const where = await pool(scored, 6, (x) => whereStreaming(tmdb, x.film.tmdb, services).catch(() => null));
  const items = scored.map((x, i) => (where[i] ? {
    key: x.p.key, a: x.p.a, b: x.p.b, score: x.p.score, reasons: x.p.reasons, stream: where[i], ext: true,
    // Which side is the outsider, whichever order the years put them in.
    outsider: x.film.key,
  } : null)).filter(Boolean);

  cachePut(ck, { anchor, items });
  return { anchor, items };
}

// Kept results minus anything that has joined your shelf since.
export const stillStreaming = (items, owned) => (items || []).filter((p) => !owned.has((p.a.key === p.outsider ? p.a : p.b).tmdb));

// ─── Films like this, streaming ─────────────────────────────────────────────────────────────────────────
// Not a double-feature partner but "more like this": candidates from TMDB's recommendations (people who liked this
// also liked) and similar titles (genre and keywords), plus the partner searches (same people, rare keywords) and a
// genre search that only returns what's streaming. Noise is cut first, then each survivor is ranked by
//   match (audience + genre overlap lead, shared people and keywords, era) > your taste > quality > popularity.
// About 45 TMDB calls the first time, so it only runs when asked; kept for 12 hours per film and service list.
const LIKE_SHOW = 10;
const LIKE_CHECK = 22;        // pre-ranked candidates that get a streaming check
const LIKE_DETAIL = 14;       // of the streaming ones, how many get credits and keywords for the full score
const NOISE = { votes: 200, rating: 6.5 };
const ODD_GENRES = [99, 10770, 10402]; // documentary, TV movie, music: only when the film itself is one
const GENRE_NAME = { 28: "Action", 12: "Adventure", 16: "Animation", 35: "Comedy", 80: "Crime", 99: "Documentary", 18: "Drama", 10751: "Family", 14: "Fantasy", 36: "History", 27: "Horror", 10402: "Music", 9648: "Mystery", 10749: "Romance", 878: "Science Fiction", 10770: "TV Movie", 53: "Thriller", 10752: "War", 37: "Western" };
const likeKey = (id, services) => "like:" + cacheKey(id, services);
const jaccard = (a, b) => { const A = new Set(a), B = new Set(b); const n = [...A].filter((x) => B.has(x)).length; return A.size + B.size ? n / (A.size + B.size - n) : 0; };
// Weighted rating: a 7.8 from 40,000 votes beats an 8.4 from 300.
const weighted = (r, v, m = 600, c = 6.8) => (v / (v + m)) * r + (m / (v + m)) * c;
const surname = (n) => n.split(" ").slice(-1)[0];

export function peekLike(anchorId, services = []) {
  const hit = readCache()[likeKey(anchorId, services)];
  return hit && Date.now() - hit.at < STREAM_TTL ? hit.items : null;
}

// Candidates for rankLike, best guesses first. seen(name, year) -> true for anything you've watched.
export async function streamingLike({ tmdb, ix, anchorId, owned = new Set(), seen = () => false, services = [], fresh = false }) {
  const ck = likeKey(anchorId, services);
  if (!fresh) { const hit = peekLike(anchorId, services); if (hit) return hit; }
  const { like: anchor, ids } = await loadAnchor(tmdb, anchorId);
  const anchorYear = anchor.yearNum;
  const odd = ODD_GENRES.filter((g) => ids.genres.includes(g));

  const base = {
    watch_region: REGION, with_watch_monetization_types: MONETIZATION, sort_by: "popularity.desc", "vote_count.gte": NOISE.votes,
    "with_runtime.gte": 60, include_adult: "false", language: "en-US", "primary_release_date.lte": todayISO(),
  };
  if (services.length) base.with_watch_providers = services.join("|");
  const kws = ids.keywords.map((k) => ({ ...k, w: ix.idfExt(k.name) })).filter((k) => k.w > 0).sort((a, b) => b.w - a.w).slice(0, 2);
  const lists = [
    ["recs", tmdb(`/movie/${anchorId}/recommendations`, { language: "en-US", page: 1 })],
    ["recs", tmdb(`/movie/${anchorId}/recommendations`, { language: "en-US", page: 2 })],
    ["similar", tmdb(`/movie/${anchorId}/similar`, { language: "en-US", page: 1 })],
    ...(ids.genres.length ? [["genre", tmdb("/discover/movie", { ...base, with_genres: ids.genres.slice(0, 2).join(",") })]] : []),
    ...ids.directors.map((id) => ["people", tmdb("/discover/movie", { ...base, with_crew: id })]),
    ...ids.dop.map((id) => ["people", tmdb("/discover/movie", { ...base, with_crew: id })]),
    ...kws.map((k) => ["keyword", tmdb("/discover/movie", { ...base, with_keywords: k.id })]),
  ];
  const got = await Promise.all(lists.map(([, p]) => p.then((j) => j.results || []).catch(() => null)));
  if (got.every((r) => r === null)) throw new Error("Couldn't reach TMDB.");

  // One entry per film, remembering which searches found it. Noise is cut here, before any per-film calls.
  const cands = new Map();
  got.forEach((list, i) => (list || []).forEach((m, rank) => {
    const year = (m.release_date || "").slice(0, 4);
    if (m.id === anchorId || owned.has(m.id) || !year || m.release_date > todayISO()) return;
    if ((m.vote_count || 0) < NOISE.votes || (m.vote_average || 0) < NOISE.rating) return;
    if ((m.genre_ids || []).some((g) => ODD_GENRES.includes(g) && !odd.includes(g))) return;
    if (seen(m.title || m.original_title || "", year)) return;
    const c = cands.get(m.id) || { m, src: {} };
    const s = lists[i][0];
    c.src[s] = Math.max(c.src[s] || 0, s === "recs" ? 1 - rank / 40 : 1); // a higher recommendation counts for more
    cands.set(m.id, c);
  }));
  const listScore = (c) => {
    const m = c.m, y = parseInt(m.release_date) || 0;
    return 3 * (c.src.recs || 0) + 1.5 * (c.src.similar ? 1 : 0) + (c.src.people ? 1.5 : 0) + (c.src.keyword ? 1 : 0) + (c.src.genre ? 0.5 : 0)
      + 4 * jaccard(ids.genres, m.genre_ids || []) + (Math.abs(y - anchorYear) <= 10 ? 1 : Math.abs(y - anchorYear) <= 20 ? 0.5 : 0)
      + 1.5 * (weighted(m.vote_average, m.vote_count) - 6.8);
  };
  const pre = [...cands.values()].map((c) => ({ ...c, pre: listScore(c) })).sort((a, b) => b.pre - a.pre).slice(0, LIKE_CHECK);

  // Only what actually streams (on your services, if you picked any) goes on; then the full look for the best of those.
  const where = await pool(pre, 6, (c) => whereStreaming(tmdb, c.m.id, services).catch(() => null));
  const streaming = pre.map((c, i) => (where[i] ? { ...c, stream: where[i] } : null)).filter(Boolean).slice(0, LIKE_DETAIL);
  const looked = await pool(streaming, 6, (c) => tmdb(`/movie/${c.m.id}`, { append_to_response: "credits,keywords", language: "en-US" }).then(likeFromTmdb).catch(() => null));

  const items = streaming.map((c, i) => {
    const film = looked[i];
    if (!film) return null;
    const shared = (a, b) => a.filter((x) => b.includes(x));
    const dirs = shared(film.directors, anchor.directors), dop = shared(film.dop, anchor.dop), mus = shared(film.music, anchor.music), cast = shared(film.cast.slice(0, 5), anchor.cast.slice(0, 5));
    const kw = film.keywords.filter((k) => anchor.keywords.includes(k)).reduce((n, k) => n + Math.max(0, ix.idfExt(k)), 0);
    const match = c.pre - 1.5 * (weighted(c.m.vote_average, c.m.vote_count) - 6.8) // quality is scored on its own below
      + 3 * dirs.length + 1.5 * dop.length + mus.length + 0.75 * cast.length + Math.min(2, kw / 3);
    const quality = 1.2 * (weighted(c.m.vote_average, c.m.vote_count) - 6.8);
    const pop = 0.1 * Math.log10(1 + (c.m.popularity || 0));
    const genres = (c.m.genre_ids || []).filter((g) => ids.genres.includes(g)).slice(0, 2).map((g) => GENRE_NAME[g]).filter(Boolean);
    const why = dirs.length ? "Also " + surname(dirs[0])
      : dop.length ? "Shot by " + surname(dop[0])
      : cast.length ? "With " + cast[0]
      : (c.src.recs || 0) >= 0.5 ? "Same crowd" + (genres.length ? " · " + genres.join(", ") : "")
      : genres.length ? genres.join(", ") : "Similar";
    return {
      key: film.key, tmdb: film.tmdb, name: film.name, year: film.year, posterPath: film.posterPath,
      directors: film.directors, dop: film.dop, music: film.music, // what taste reads
      score: match + quality + pop, why, rating: Math.round(c.m.vote_average * 10) / 10, stream: c.stream,
    };
  }).filter(Boolean);

  cachePut(ck, { items });
  return items;
}

// The list as it stands for you right now: nothing you own or have seen, your taste added to each score, best first.
// taste(film) -> roughly -3..+3 from your ratings of its people.
export function rankLike(items, { owned = new Set(), seen = () => false, taste = () => 0 } = {}) {
  return (items || []).filter((x) => !owned.has(x.tmdb) && !seen(x.name, x.year)).map((x) => {
    const you = Math.max(-3, Math.min(3, taste(x)));
    return { ...x, score: x.score + you, liked: you >= 1 };
  }).sort((a, b) => b.score - a.score).slice(0, LIKE_SHOW);
}

// "Max · Tubi (free)" for a pair card.
export const streamLine = (stream) => (stream?.on || []).slice(0, 3).map((p) => p.name + (KIND_LABEL[p.kind] ? " (" + KIND_LABEL[p.kind] + ")" : "")).join(" · ");

// Every service TMDB lists for the region, the prominent ones first. Kept for two weeks.
export async function loadProviders(tmdb) {
  const c = readJSON("shelf-providers", null);
  if (c && c.region === REGION && Date.now() - c.at < PROVIDER_TTL && c.list?.length) return c.list;
  const j = await tmdb("/watch/providers/movie", { watch_region: REGION, language: "en-US" });
  const rank = (p) => p.display_priorities?.[REGION] ?? p.display_priority ?? 999;
  const list = (j.results || []).slice().sort((a, b) => rank(a) - rank(b)).slice(0, 80)
    .map((p) => ({ id: p.provider_id, name: p.provider_name, logo: p.logo_path || null }));
  store.set("shelf-providers", JSON.stringify({ region: REGION, at: Date.now(), list }));
  return list;
}
