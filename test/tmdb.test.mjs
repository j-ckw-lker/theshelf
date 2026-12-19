import assert from "node:assert/strict";
import { test } from "node:test";
import handler from "../api/tmdb.js";

test("TMDB movie discovery forwards genre and provider filters", async (t) => {
  const savedKey = process.env.TMDB_API_KEY;
  process.env.TMDB_API_KEY = "synthetic-test-key";
  t.after(() => {
    if (savedKey === undefined) delete process.env.TMDB_API_KEY;
    else process.env.TMDB_API_KEY = savedKey;
  });

  const upstream = t.mock.method(globalThis, "fetch", async () => new Response('{"results":[]}'));
  const res = {
    setHeader() {},
    status(code) { this.statusCode = code; return this; },
    send(body) { this.body = body; },
  };

  await handler({ query: {
    path: "/discover/movie",
    with_genres: "27,53",
    with_watch_providers: "8|337",
    watch_region: "US",
    unsupported_parameter: "ignored",
  } }, res);

  assert.equal(res.statusCode, 200);
  assert.deepEqual(JSON.parse(res.body), { results: [] });
  assert.equal(upstream.mock.callCount(), 1);
  const [url] = upstream.mock.calls[0].arguments;
  assert.equal(url.pathname, "/3/discover/movie");
  assert.equal(url.searchParams.get("with_genres"), "27,53");
  assert.equal(url.searchParams.get("with_watch_providers"), "8|337");
  assert.equal(url.searchParams.get("watch_region"), "US");
  assert.equal(url.searchParams.has("unsupported_parameter"), false);
});
