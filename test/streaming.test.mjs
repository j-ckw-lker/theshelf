// Streaming suggestions: what's kept for 12 hours is TMDB's answer; owned, seen and taste are applied when it's shown.
import assert from "node:assert/strict";
import { createServer } from "vite";

const v = await createServer({ server: { middlewareMode: true }, appType: "custom", logLevel: "silent" });
const mem = new Map();
globalThis.localStorage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, x) => mem.set(k, x) };
try {
  const { streamingLike, peekLike, rankLike, stillStreaming } = await v.ssrLoadModule("/src/services/streaming.js");
  const { seenIn, tasteModel } = await v.ssrLoadModule("/src/data/history.js");

  // Twelve lookalikes, each by its own director, all streaming.
  const movie = (id) => ({ id, title: "Film " + id, release_date: "1995-01-01", vote_count: 5000, vote_average: 7.5, genre_ids: [80], genres: [{ id: 80, name: "Crime" }], popularity: 10,
    credits: { crew: [{ id: id + 1000, name: "Director " + id, job: "Director" }], cast: [] }, keywords: { keywords: [] } });
  let calls = 0;
  const tmdb = async (path, { page } = {}) => {
    calls++;
    if (/watch\/providers/.test(path)) return { results: { US: { flatrate: [{ provider_id: 8, provider_name: "Netflix" }] } } };
    if (/recommendations/.test(path)) return { results: page === 1 ? Array.from({ length: 12 }, (_, i) => movie(i + 2)) : [] };
    const id = path.match(/^\/movie\/(\d+)$/);
    return id ? movie(+id[1]) : { results: [] };
  };
  const ask = { tmdb, ix: { idfExt: () => 0 }, anchorId: 1 };
  await streamingLike({ ...ask, seen: seenIn({}, new Set(["film 13|1995"])) });
  const spent = calls, found = peekLike(1);
  assert.ok(!found.some((x) => x.tmdb === 13), "on the Letterboxd watched list: never fetched");
  assert.equal((await streamingLike(ask)).length, found.length);
  assert.equal(calls, spent, "a second ask within 12 hours costs no lookups");

  const names = (o) => rankLike(found, o).map((x) => x.name);
  assert.equal(names().length, 10, "ten shown");
  assert.equal(names()[0], "Film 2");
  assert.ok(!names({ owned: new Set([2]) }).includes("Film 2"), "bought since: gone");
  assert.ok(!names({ seen: seenIn({ "Film 2|1995": [{ date: "2026-12-22" }] }) }).includes("Film 2"), "watched since: gone");
  assert.equal(names({ owned: new Set([2]) }).length, 10, "the next one moves up");
  const loved = Array.from({ length: 5 }, () => ({ rating: 5, directors: ["Director 9"], dop: [], music: [] }));
  const top = rankLike(found, { taste: tasteModel(loved) })[0];
  assert.deepEqual([top.name, top.liked], ["Film 9", true], "rated their other films highly since: moves to the top");
  assert.deepEqual(rankLike(null), []);

  const pair = (a, b, outsider) => ({ a: { key: a, tmdb: 1 }, b: { key: b, tmdb: 7 }, outsider });
  assert.equal(stillStreaming([pair("tmdb:1", "tmdb:7", "tmdb:7")], new Set([1])).length, 1, "owning the anchor is fine");
  assert.equal(stillStreaming([pair("tmdb:1", "tmdb:7", "tmdb:7")], new Set([1, 7])).length, 0, "bought the partner since: gone");
  console.log("streaming ok");
} finally { await v.close(); }
