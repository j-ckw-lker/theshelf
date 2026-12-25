import assert from "node:assert/strict";
import { test } from "node:test";
import omdb from "../api/omdb.js";
import upc from "../api/upc.js";

function response() {
  return {
    headers: {},
    setHeader(name, value) { this.headers[name.toLowerCase()] = value; },
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
    send(body) { this.body = body; return this; },
  };
}

const request = (query) => ({ query, headers: { "sec-fetch-site": "same-origin", host: "example.test" } });

function omdbEnv(t) {
  const saved = { tmdb: process.env.TMDB_API_KEY, omdb: process.env.OMDB_API_KEY };
  process.env.TMDB_API_KEY = "synthetic-tmdb-key";
  process.env.OMDB_API_KEY = "synthetic-omdb-key";
  t.after(() => {
    if (saved.tmdb === undefined) delete process.env.TMDB_API_KEY; else process.env.TMDB_API_KEY = saved.tmdb;
    if (saved.omdb === undefined) delete process.env.OMDB_API_KEY; else process.env.OMDB_API_KEY = saved.omdb;
  });
}

test("OMDb does not cache a TMDB outage as a missing score", async (t) => {
  omdbEnv(t);
  t.mock.method(globalThis, "fetch", async () => new Response("unavailable", { status: 503 }));
  const res = response();
  await omdb(request({ tmdb: "603" }), res);
  assert.equal(res.statusCode, 502);
  assert.equal(res.headers["cache-control"], undefined);
});

test("OMDb rejects an upstream outage or malformed success", async (t) => {
  omdbEnv(t);
  for (const upstream of [new Response("unavailable", { status: 503 }), new Response("not json")]) {
    const fetch = t.mock.method(globalThis, "fetch", async (url) => String(url).includes("themoviedb")
      ? Response.json({ imdb_id: "tt0133093" }) : upstream);
    const res = response();
    await omdb(request({ tmdb: "603" }), res);
    assert.equal(res.statusCode, 502);
    assert.equal(res.headers["cache-control"], undefined);
    fetch.mock.restore();
  }
});

test("OMDb caches a confirmed movie miss", async (t) => {
  omdbEnv(t);
  t.mock.method(globalThis, "fetch", async (url) => String(url).includes("themoviedb")
    ? Response.json({ imdb_id: "tt0133093" }) : Response.json({ Response: "False", Error: "Movie not found!" }));
  const res = response();
  await omdb(request({ tmdb: "603" }), res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.found, false);
  assert.match(res.headers["cache-control"], /604800/);
});

test("barcode lookup does not cache an upstream outage as not found", async (t) => {
  t.mock.method(globalThis, "fetch", async () => new Response("unavailable", { status: 503 }));
  const res = response();
  await upc(request({ code: "012345678905" }), res);
  assert.equal(res.statusCode, 502);
  assert.equal(res.headers["cache-control"], undefined);
});

test("barcode lookup distinguishes malformed data from a confirmed miss", async (t) => {
  for (const [payload, status] of [[{}, 502], [{ items: [] }, 404]]) {
    const fetch = t.mock.method(globalThis, "fetch", async () => Response.json(payload));
    const res = response();
    await upc(request({ code: "012345678905" }), res);
    assert.equal(res.statusCode, status);
    assert.equal(Boolean(res.headers["cache-control"]), status === 404);
    fetch.mock.restore();
  }
});

test("barcode lookup tells the per-minute limit from the day's", async (t) => {
  for (const [code, reset, wait] of [["TOO_FAST", 20, 21], ["TOO_FAST", 9000, 30], ["EXCEED_LIMIT", 9000, undefined]]) {
    const fetch = t.mock.method(globalThis, "fetch", async () => Response.json({ code }, { status: 429, headers: { "x-ratelimit-reset": String(Math.floor(Date.now() / 1000) + reset) } }));
    const res = response();
    await upc(request({ code: "012345678905" }), res);
    assert.equal(res.statusCode, 429);
    assert.ok(res.body.wait === wait || Math.abs(res.body.wait - wait) <= 1, code);
    assert.equal(res.headers["cache-control"], undefined);
    fetch.mock.restore();
  }
});

test("Letterboxd feed carries review text and the spoiler flag, but not the plain 'Watched on' line", async () => {
  const { default: handler } = await import("../api/letterboxd.js");
  const item = (n, desc) => `<item><link>https://letterboxd.com/j_ck/film/heat/</link><guid>letterboxd-review-${n}</guid>`
    + `<letterboxd:watchedDate>2026-12-0${n}</letterboxd:watchedDate><letterboxd:filmTitle>Heat</letterboxd:filmTitle>`
    + `<letterboxd:filmYear>1995</letterboxd:filmYear><description><![CDATA[ <p><img src="x.jpg"/></p> ${desc} ]]></description></item>`;
  globalThis.fetch = async () => new Response(`<rss>${item(1, "<p>Watched on Monday December 1, 2026.</p>")}`
    + `${item(2, "<p>accurate <i>title</i></p> <p>two<br />lines</p>")}${item(3, "<p><em>This review may contain spoilers.</em></p> <p>he dies</p>")}</rss>`);
  const res = response();
  await handler({ query: {} }, res);
  const [plain, reviewed, spoiled] = res.body.entries;
  assert.equal(plain.review, undefined);
  assert.equal(reviewed.review, "accurate <i>title</i>\n\ntwo\nlines");
  assert.equal(reviewed.url, "https://letterboxd.com/j_ck/film/heat/");
  assert.deepEqual([spoiled.review, spoiled.spoiler], ["he dies", true]);
});
