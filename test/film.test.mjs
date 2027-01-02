// What a film page shows and stores (data/film.js, data/copies.js), the reviews list's de-duplication, and search text matching.
import assert from "node:assert/strict";
import { createServer } from "vite";

const v = await createServer({ server: { middlewareMode: true }, appType: "custom", logLevel: "silent" });
const { deriveFilm, copiesUpdate, creditedOn } = await v.ssrLoadModule("/src/data/film.js");
const { countriesUpdate, countryName, allCountries } = await v.ssrLoadModule("/src/data/countries.js");
const { textMatch, closest } = await v.ssrLoadModule("/src/lib.js");
const { movieId, writersOf } = await v.ssrLoadModule("/src/services/tmdb.js");

const raw = { name: "Tokyo Drifter", year: "1966", rating: null, lastWatched: "2024-03-01", edition: "" };
const K = "Tokyo Drifter|1966";
const film = (u = {}, log = [], r = {}) => deriveFilm({ ...raw, ...r }, { [K]: u }, { [K]: log });

// Ratings: a newer one from the Letterboxd diary shows; one set here wins; an old watch doesn't override the export.
assert.equal(film({}, [{ date: "2026-12-20", rating: 4 }]).rating, 4, "rated on Letterboxd after the export");
assert.equal(film({}, [{ date: "2026-12-20", rating: 4 }], { rating: 3 }).rating, 4, "re-rated on a rewatch");
assert.equal(film({}, [{ date: "2026-12-20", rating: 4 }, { date: "2026-12-21" }]).rating, 4, "a later unrated watch keeps it");
assert.equal(film({}, [{ date: "2020-01-01", rating: 2 }], { rating: 3 }).rating, 3, "an older watch");
assert.equal(film({ rating: 5 }, [{ date: "2026-12-20", rating: 4 }]).rating, 5, "set here");
assert.equal(film({ rating: null }, [{ date: "2026-12-20", rating: 4 }]).rating, null, "set here to not rated");

// Writers: a script's writers are split between two jobs on TMDB, a story credit is the fallback, a novelist never counts.
const crew = (...l) => l.map(([name, job]) => ({ name, job }));
assert.deepEqual(writersOf(crew(["Roger Avary", "Screenplay"], ["Quentin Tarantino", "Writer"], ["Quentin Tarantino", "Screenplay"])), ["Roger Avary", "Quentin Tarantino"]);
assert.deepEqual(writersOf(crew(["Stephen King", "Novel"], ["Ian Fleming", "Characters"])), []);
assert.deepEqual(writersOf(crew(["A", "Story"], ["B", "Novel"])), ["A"]);
// A film re-matched before writers were kept never shows the wrong film's; it takes the looked-up ones.
const wrong = { writers: ["Wrong Film"] }, matched = { match: { tmdb: 5 } };
assert.deepEqual(film(matched, [], wrong).writers, []);
assert.deepEqual(deriveFilm({ ...raw, ...wrong }, { [K]: matched }, {}, [], [], { 5: ["Right"] }).writers, ["Right"]);
assert.ok(creditedOn(film({}, [], wrong)).includes("Wrong Film"));

// Countries: yours replace TMDB's, an emptied list stays empty, and picking TMDB's own again stores nothing.
const tmdbC = { countries: ["US", "JP"] };
assert.deepEqual(film({}, [], tmdbC).countries, ["US", "JP"]);
const inJapan = film({ countries: ["JP"] }, [], tmdbC);
assert.deepEqual([inJapan.countries, inJapan.countriesSet, inJapan.tmdbCountries], [["JP"], true, ["US", "JP"]]);
assert.deepEqual(film({ countries: [] }, [], tmdbC).countries, []);
assert.deepEqual(film({ countries: ["JP"], match: { countries: ["FR"] } }, [], tmdbC).countries, ["JP"], "a re-match keeps the country you set");
assert.deepEqual(countriesUpdate(inJapan, ["JP", "US"]), { countries: undefined });
assert.deepEqual(countriesUpdate(inJapan, []), { countries: [] });
assert.equal(countriesUpdate(film(), []).countries, undefined);
assert.deepEqual(["SU", "HK", "KR", "GB"].map(countryName), ["Soviet Union", "Hong Kong", "South Korea", "UK"]);
const every = allCountries();
assert.ok(every.every(([c, name]) => name !== c || c === "US") && new Set(every.map((x) => x[1])).size === every.length, "each has a name of its own");

// Copies: a code you redeem turns Digital on, saving anything else leaves it as it reads, and only placeholder ids are replaced.
const code = { id: "s9k2x1", format: "4K UHD", package: [], code: "4K" };
const f = film({ copies: [code], digital: null });
assert.deepEqual(copiesUpdate(f, [code]), { copies: [code] }, "nothing redeemed: digital untouched, a real id starting with s kept");
assert.equal(copiesUpdate(f, [{ ...code, codeRedeemed: true }]).digital, "4K");
assert.equal(copiesUpdate(film({ copies: [code], digital: "4K" }), [{ ...code, code: "HD", codeRedeemed: true }]).digital, "4K", "never lowers it");
assert.equal(copiesUpdate(film({ copies: [{ ...code, codeRedeemed: true }], digital: null }), [{ ...code, codeRedeemed: true, note: "x" }]).digital, undefined, "Digital switched off by hand stays off");
const guessed = copiesUpdate(f, [{ ...code, id: "s0" }, { ...code, id: "s1" }]).copies.map((c) => c.id);
assert.ok(guessed.every((id) => !/^s\d$/.test(id)) && guessed[0] !== guessed[1]);

// Search ignores case, accents and which apostrophe the keyboard types.
const finds = (q, ...t) => !!textMatch(q)(...t);
assert.ok(finds("inarritu", "Alejandro G. Iñárritu") && finds("Amélie", "Amelie") && finds("kieslowski", "Krzysztof Kieślowski"));
assert.ok(finds("rosemary’s", "Rosemary's Baby") && finds("rosemarys", "Rosemary's Baby") && finds("wall-e", "WALL·E"));
assert.ok(!finds("heat", "Alien", "Aliens"));
assert.equal(textMatch("  "), null);
// Spaces and hyphens can be left out or put in, but only whole words join up.
assert.ok(finds("bladerunner", "Blade Runner") && finds("spiderman", "Spider-Man: No Way Home") && finds("wall e", "WALL·E") && finds("bladeru", "Blade Runner"));
assert.ok(!finds("theart", "Breathe Art") && !finds("lerun", "Blade Runner"));
// A search with no answer offers the closest spelling, and nothing at all when it isn't close.
const near = (q) => closest(["The Godfather", "Blade Runner", "Alfred Hitchcock", "Heat", "Goodfellas"], q, (x) => [x]);
assert.deepEqual([near("godfahter"), near("hichcock"), near("bladerunnr"), near("zzzqqq"), near("haet")], [["The Godfather"], ["Alfred Hitchcock"], ["Blade Runner"], [], []]);

assert.deepEqual([movieId({ tmdb: 5 }), movieId({ tmdb: 5, tmdbType: "tv" }), movieId({})], [5, null, null]);

// A corrected film (renames.js) keeps what was saved on the wrong one.
const { MOVE, pendingRenames } = await v.ssrLoadModule("/src/data/renames.js");
const [A, B] = ["Dawn|1978", "Dawn|2004"], renamed = { [A]: B };
const old = {
  userData: { [A]: { copies: [code], note: "old", poster: "/wrong.jpg" }, [B]: { note: "new" }, [K]: { note: "x" } },
  watchLog: { [A]: [{ date: "2026-12-20" }], [B]: [{ date: "2026-10-13", rating: 3.5 }] },
  deck: [{ key: A, added: "2026-12-20" }, { key: K, added: "2026-12-20" }], programs: [{ id: "p", a: K, b: A }], reviews: [{ id: "r", key: A }],
};
const moved = Object.fromEntries(Object.entries(MOVE).map(([k, fn]) => [k, fn(old[k], A, B)]));
assert.deepEqual(moved.userData, { [K]: { note: "x" }, [B]: { copies: [code], note: "new" } }, "copies follow, the wrong film's poster doesn't");
assert.deepEqual(moved.watchLog, { [B]: [{ date: "2026-10-13", rating: 3.5 }, { date: "2026-12-20" }] });
assert.deepEqual([moved.deck.map((x) => x.key), moved.programs, moved.reviews[0].key], [[B, K], [{ id: "p", a: K, b: B }], B]);
for (const [k, fn] of Object.entries(MOVE)) assert.equal(fn(moved[k], A, B), moved[k], k + ": nothing left to move, same object back");
assert.equal(pendingRenames({ userData: {}, added: [] }, renamed).length, 1);
assert.equal(pendingRenames({ userData: {}, added: [{ name: "Dawn", year: "1978" }] }, renamed).length, 0, "the original, bought later");
assert.equal(pendingRenames({ userData: { [A]: { removed: "2026-12-01" } }, added: [] }, renamed).length, 0, "a removed film stays removed");
await v.close();
console.log("film ok");
process.exit(0);
