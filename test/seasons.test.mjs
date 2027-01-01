// Run with: npm test
import assert from "node:assert/strict";
import { createServer } from "vite";

const v = await createServer({ server: { middlewareMode: true }, appType: "custom", logLevel: "silent" });
try {
  const S = await v.ssrLoadModule("/src/data/seasons.js");
  const sh = await v.ssrLoadModule("/src/data/shelves.js");
  const raw = (await v.ssrLoadModule("/src/data/bundled/collection.json")).default;
  const owned = new Set((Array.isArray(raw) ? raw : raw.films).map((f) => f.name + "|" + f.year));
  const seed = (await v.ssrLoadModule("/src/data/bundled/seasons.json")).default.films;
  let n = 0;
  const t = (name, fn) => { fn(); n++; console.log("ok  " + name); };

  t("seed matches owned films by name + year", () => {
    const missing = seed.filter((f) => !owned.has(f.name + "|" + f.year)).map((f) => f.name + " " + f.year);
    assert.deepEqual(missing, []);
  });
  t("seed maps names to ids, multi-select kept", () => {
    assert.deepEqual(S.SEASON_SEED["Singin' in the Rain|1952"], ["fall"]);
    assert.deepEqual(S.SEASON_SEED["Black Christmas|1974"], ["winter", "christmas", "halloween"]);
    assert.equal(S.SEASON_SEED["Heat|1995"], undefined); // not in the file stays untagged
  });
  t("seed only fills films with no season data of their own", () => {
    assert.deepEqual(S.filmSeasons({}, "The Shining|1980"), ["winter", "halloween"]);
    assert.deepEqual(S.filmSeasons(undefined, "The Shining|1980"), ["winter", "halloween"]);
    assert.deepEqual(S.filmSeasons({ seasons: ["fall"] }, "The Shining|1980"), ["fall"]);
    assert.deepEqual(S.filmSeasons({ seasons: [] }, "The Shining|1980"), []); // cleared by hand stays cleared
    assert.deepEqual(S.filmSeasons({ note: "x" }, "Heat|1995"), []);
  });
  t("defaults: Fall, Summer, Winter, Christmas, Halloween, no Spring", () => {
    assert.deepEqual(S.seasonList().map((x) => x[1]), ["Fall", "Summer", "Winter", "Christmas", "Halloween"]);
  });
  t("rename, remove and create-your-own", () => {
    const cfg = { custom: [{ id: "s:1", name: "Mardi Gras" }], names: { fall: "Autumn" }, hidden: ["summer"] };
    assert.deepEqual(S.seasonList(cfg).map((x) => x[1]), ["Autumn", "Winter", "Christmas", "Halloween", "Mardi Gras"]);
  });
  t("filter has No season yet; hidden-only films count as untagged", () => {
    const list = S.seasonList({ hidden: ["fall"], names: {}, custom: [] });
    const opts = S.seasonOptions(list);
    const none = opts.find((o) => o[0] === "noseason")[2];
    assert.equal(none({ seasons: [] }), true);
    assert.equal(none({ seasons: ["fall"] }), true);
    assert.equal(none({ seasons: ["winter"] }), false);
  });
  t("zero-count seasons are left out of the filter, No season yet is not", () => {
    const opts = S.seasonOptions(S.seasonList(), (test) => (test({ seasons: ["fall"] }) ? 1 : 0));
    assert.deepEqual(opts.map((o) => o[0]), ["fall", "noseason"]);
  });
  t("Season filter group sits right after Feel (Home picker)", () => {
    const keys = sh.makeFilters([], [], [], undefined, S.seasonList()).map((g) => g[0]);
    assert.equal(keys[keys.indexOf("feel") + 1], "season");
  });
  t("Home picker filter narrows by season", () => {
    const defs = sh.makeFilters([], [], [], undefined, S.seasonList());
    const test = sh.filterTest(defs, { season: "halloween" });
    const f = (seasons) => ({ tags: [], seasons, themes: [] });
    assert.equal(test(f(["halloween"])), true);
    assert.equal(test(f(["fall"])), false);
    assert.equal(sh.filterTest(defs, { season: "noseason" })(f([])), true);
  });

  t("Tonight: several picks in a group mean any of them, feels mean all, and filters saved by older builds still work", () => {
    const defs = [["vibe", "Mood", [["a", "A", (f) => f.is.includes("a")], ["b", "B", (f) => f.is.includes("b")]]], ["feel", "Feel", [["x", "X", (f) => f.is.includes("x")], ["y", "Y", (f) => f.is.includes("y")]]]];
    const fits = (filters, ...is) => sh.filterTest(defs, filters)({ tags: [], is });
    assert.deepEqual([fits({ vibe: ["a", "b"] }, "a"), fits({ vibe: ["a", "b"] }, "b"), fits({ vibe: ["a", "b"] }, "x")], [true, true, false]);
    assert.deepEqual([fits({ feel: ["x", "y"] }, "x"), fits({ feel: ["x", "y"] }, "x", "y")], [false, true]);
    assert.deepEqual([fits({ vibe: "a" }, "b"), fits({ vibe: "any" }, "b"), fits({ vibe: [] }, "b"), fits({ vibe: ["gone"] }, "b")], [false, true, true, true]);
    assert.deepEqual(sh.toggleFilter(sh.toggleFilter({ vibe: "a" }, "vibe", "b"), "vibe", "a"), { vibe: ["b"] });
  });

  // ── Home shelves ──
  const films = (Array.isArray(raw) ? raw : raw.films).map((f) => ({
    ...f, key: f.name + "|" + f.year, keywords: f.keywords || [], genres: f.genres || [], countries: f.countries || [],
    directors: f.directors || [], dop: f.dop || [], music: f.music || [], cast: f.cast || [], tags: [], copies: [], badges: [], themes: [],
    recentRank: 99, yearNum: f.year, special: false, seasons: S.filmSeasons({}, f.name + "|" + f.year),
  }));
  const shelvesOn = (iso, cfg) => sh.buildRecipes(films, [], undefined, cfg, new Date(iso + "T12:00:00")).filter((r) => r.id.startsWith("season:"));
  const ids = (list) => list.map((r) => r.id.slice(7)).sort();
  t("season windows", () => {
    assert.equal(S.seasonActive("halloween", new Date("2026-10-15T12:00:00")), true);
    assert.equal(S.seasonActive("halloween", new Date("2026-11-02T12:00:00")), false);
    assert.equal(S.seasonActive("winter", new Date("2027-01-10T12:00:00")), true); // wraps over New Year
    assert.equal(S.seasonActive("winter", new Date("2026-07-04T12:00:00")), false);
    assert.equal(S.seasonActive("summer", new Date("2026-07-04T12:00:00")), true);
  });
  t("October: Halloween and Fall, neither pinned", () => {
    const on = shelvesOn("2026-10-15");
    assert.deepEqual(ids(on), ["fall", "halloween"]);
    assert.equal(on.some((r) => r.pin), false);
  });
  t("Christmas has no shelf: late November is Fall only; December's Winter shelf carries Christmas films", () => {
    assert.deepEqual(ids(shelvesOn("2026-11-22")), ["fall"]);
    const dec = shelvesOn("2026-12-05");
    assert.deepEqual(ids(dec), ["winter"]);
    const xmasOnly = { seasons: ["christmas"] };
    assert.equal(dec[0].test(xmasOnly), true);
  });
  t("January: Winter drops the Christmas-only films", () => {
    const jan = shelvesOn("2027-01-10");
    assert.deepEqual(ids(jan), ["winter"]);
    assert.equal(jan[0].test({ seasons: ["christmas"] }), false);
    assert.equal(jan[0].test({ seasons: ["winter", "christmas"] }), true);
  });
  t("July: just Summer. Removed or renamed built-ins are respected", () => {
    assert.deepEqual(ids(shelvesOn("2026-07-04")), ["summer"]);
    assert.deepEqual(ids(shelvesOn("2026-07-04", { hidden: ["summer"], names: {}, custom: [] })), []);
    assert.equal(shelvesOn("2026-07-04", { hidden: [], names: { summer: "Beach" }, custom: [] })[0].title, "Beach watches");
  });
  t("season shelves cycle with the rest: not always dealt first", () => {
    const all = sh.buildRecipes(films, [], undefined, undefined, new Date("2026-10-15T12:00:00"));
    // Blocking a film takes it out of the rows and moves nothing else; a shelf left with one film sits out.
    const mk = (id, n) => ({ id, title: id, kind: "vibe", min: 3, films: Array.from({ length: n }, (_, i) => ({ key: id + i })) });
    const plain = ["a", "b", "c", "d", "e"].map((id) => mk(id, 9));
    const blocked = plain.map((r) => ({ ...r, films: r.films.map((f) => (f.key === "a4" || /^c[0-7]$/.test(f.key) ? { ...f, offShelves: true } : f)) }));
    const rows = (rs, pins) => sh.dealShelves(rs, 7, 5, pins).map((s) => s.id + ":" + s.deal.map((f) => f.key).join());
    assert.deepEqual(rows(blocked, ["c"]), rows(plain, ["c"]).filter((r) => !r.startsWith("c:")).map((r) => r.replace(/,a4|a4,/, "")));
    assert.ok(!rows(blocked).join().includes("a4") && rows(blocked).length === 4);
    const firsts = new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((seed) => sh.dealShelves(all, seed, 1)[0].id));
    assert.equal(firsts.size > 1, true);
  });
  t("a shelf needs 8 films to be dealt, a director's 4, a pinned one nothing extra", () => {
    const mk = (id, n) => ({ id, title: id, kind: "vibe", films: Array.from({ length: n }, (_, i) => ({ key: id + i })) });
    const ids = (pins) => sh.dealShelves([mk("tag:x", 7), mk("tag:y", 8), mk("dir:A", 4), mk("dir:B", 3), mk("mus:C", 6)], 7, 9, pins).map((s) => s.id);
    assert.deepEqual(ids().sort(), ["dir:A", "tag:y"]);
    assert.deepEqual(ids(["mus:C"]).sort(), ["dir:A", "mus:C", "tag:y"]);
  });
  t("no color or Set at Christmas shelves on Home", () => {
    const all = sh.buildRecipes(films, [], undefined, undefined, new Date("2026-12-15T12:00:00"));
    assert.equal(all.some((r) => r.kind === "color" || r.id === "christmas" || r.id === "season:christmas"), false);
  });
  t("no Double features shelf is built", () => {
    const all = sh.buildRecipes(films, [], undefined, undefined, new Date("2026-10-15T12:00:00"));
    assert.equal(all.some((r) => r.kind === "pairs" || r.id === "pairs"), false);
  });
  t("season shelves stay out of the Home picker's Shelf group", () => {
    const defs = sh.makeFilters([], [], shelvesOn("2026-10-15"), undefined, S.seasonList());
    const shelf = defs.find((g) => g[0] === "shelf");
    assert.equal(!!shelf && shelf[2].some((o) => String(o[0]).startsWith("season:")), false);
  });
  t("black and white: keyword + hand-checked list + your B&W tag, and the tag gets no shelf of its own", () => {
    const bw = sh.THEMES.find(([id]) => id === "bw")[2];
    const all = (Array.isArray(raw) ? raw : raw.films).map((f) => ({ ...f, key: f.name + "|" + f.year, keywords: f.keywords || [], tags: [] }));
    const hits = all.filter(bw).map((f) => f.name);
    assert.equal(["Seven Samurai", "Raging Bull", "Yojimbo", "Psycho", "12 Angry Men"].every((x) => hits.includes(x)), true);
    assert.equal(["Vertigo", "Rope", "Stalker", "Oppenheimer"].some((x) => hits.includes(x)), false);
    assert.equal(bw({ keywords: [], key: "x|1", tags: ["b&w"] }), true);
    assert.equal(bw({ keywords: [], key: "x|1", tags: ["Black and White"] }), true);
    const r = sh.buildRecipes(films.map((f) => ({ ...f, tags: ["B&W"] })), ["B&W", "comfort"], undefined, undefined, new Date("2026-12-15T12:00:00"));
    assert.equal(r.some((x) => x.id === "tag:B&W"), false);
    console.log("    " + hits.length + " black-and-white films in the collection");
  });
  console.log(`\n${n} passed`);
} finally {
  await v.close();
}

