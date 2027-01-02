import assert from "node:assert/strict";
import { logNo, logNumbers, byLastWatch } from "../src/data/log-order.js";
import { reviewOrder } from "../src/data/reviews.js";
import { allWatches, withRewatches, wrapStats, watchHours, topDirectors, topActors, factKey } from "../src/data/watches.js";

const film = (name, year, views, extra = {}) => ({ key: name + "|" + year, name, year, views, diary: [], directors: ["Someone"], rating: null, runtime: 100, ...extra });

// Seen for the first time in March, again in November (Letterboxd flags the second one): one first watch, one rewatch.
const heat = film("Heat", "1995", ["2026-03-01", "2026-11-02"], { diary: [{ date: "2026-11-02", rewatch: true }] });
// Seen in 2024, once in 2026: a rewatch.
const alien = film("Alien", "1979", ["2024-05-05", "2026-06-06"]);
let st = wrapStats([heat, alien], {}, "2026");
assert.equal(st.watches, 3);
assert.equal(st.unique, 2);
assert.equal(st.rewatches, 2, "Heat's second watch and Alien count, Heat's first watch doesn't");
assert.equal(st.firsts, 1, "only Heat was new this year");

// Letterboxd's spelling of a shelf film: its diary entries are that film's watches, not a second film.
const seven = film("Amelie", "2001", ["2026-02-02"]);
const log = { "Amélie|2001": [{ date: "2026-02-02", rating: 5 }, { date: "2026-08-08", rewatch: true }] };
const w = allWatches([seven], log);
assert.equal(w.length, 2, "the shared date is one watch, the other date is added");
assert.ok(w.every((x) => x.film === seven), "both belong to the shelf film");
assert.equal(w.find((x) => x.date === "2026-02-02").rating, 5, "the diary's rating fills the shelf watch");
st = wrapStats([seven], log, "2026");
assert.equal(st.shelfShare, 100);
assert.equal(st.unique, 1);
assert.equal(st.fives.length, 1);

// A film you don't own stays its own film; a year off by one still resolves.
const w2 = allWatches([seven], { "amélie|2002": [{ date: "2026-03-03" }], "Tusk|2014": [{ date: "2026-04-04" }] });
assert.equal(w2.filter((x) => x.film === seven).length, 2);
assert.equal(w2.filter((x) => !x.film).length, 1);

// Flag on the first watch in range: Letterboxd knew it was a rewatch even with no earlier watch on record.
assert.deepEqual(withRewatches(allWatches([], { "Jaws|1975": [{ date: "2026-01-01", rewatch: true }, { date: "2026-02-01" }] })).map((x) => x.re), [true, true]);

// Hours: shelf runtimes plus looked-up runtimes for films you don't own.
assert.equal(watchHours(allWatches([alien], { "Tusk|2014": [{ date: "2026-04-04" }] }), { "Tusk|2014": { min: 102, directors: ["Kevin Smith"] } }), Math.round((100 * 2 + 102) / 60));

// Directors: different films count, owned or not, for each co-director; a rewatch adds nothing but breaks a tie.
const log3 = { "The Odyssey|2026": [{ date: "2026-07-16" }, { date: "2026-07-26" }], "Hail, Caesar!|2016": [{ date: "2026-05-01" }], "Unknown|1990": [{ date: "2026-05-02" }] };
const facts = { "The Odyssey|2026": { min: 170, directors: ["Christopher Nolan"] }, "Hail, Caesar!|2016": { min: 106, directors: ["Ethan Coen", "Joel Coen"] } };
st = wrapStats([film("Fargo", "1996", ["2026-01-01"], { directors: ["Joel Coen"] })], log3, "2026");
assert.deepEqual(topDirectors(st.films, facts).map((d) => [d.name, d.films, d.watches]), [["Joel Coen", 2, 2], ["Christopher Nolan", 1, 2], ["Ethan Coen", 1, 1]]);

// Actors: the looked-up cast wins over a shelf film's three names, which stand in until it arrives. Shelf films are looked up by TMDB number.
const eleven = film("Ocean's Eleven", "2001", ["2026-01-01"], { tmdb: 161, cast: ["George Clooney", "Brad Pitt", "Andy Garcia"] });
const show = film("Shogun", "1980", ["2026-01-02"], { tmdb: 161, tmdbType: "tv", cast: ["Richard Chamberlain"] });
st = wrapStats([eleven, show], { "The Odyssey|2026": log3["The Odyssey|2026"] }, "2026");
assert.deepEqual(st.films.map(factKey).sort(), ["The Odyssey|2026", "movie/161", "tv/161"]);
assert.equal(topActors(st.films)[0].name, "Andy Garcia");
const casts = { "The Odyssey|2026": { cast: ["Matt Damon"] }, "movie/161": { cast: ["George Clooney", "Brad Pitt", "Andy Garcia", "Matt Damon"] } };
assert.deepEqual(topActors(st.films, casts)[0], { name: "Matt Damon", films: 2, watches: 3 });

// Three films in one day (Jan 1 2027, real ids): the last one logged comes first, whatever its title. One logged only here is newer still.
const day = "2027-01-01", three = ["Branded to Kill|1967", "The Man Who Shot Liberty Valance|1962", "Pusher II|2004"], ids = [1671804369, 1673089014, 1673402750];
const seenIds = Object.fromEntries(ids.map((n, i) => ["letterboxd-review-" + n, three[i] + "@" + day]));
const log4 = Object.fromEntries([...three, "Zodiac|2007"].map((k) => [k, [{ date: day }]]));
const sorted = allWatches([], log4, logNumbers(seenIds));
assert.deepEqual(sorted.map((x) => x.title), ["Zodiac", "Pusher II", "The Man Who Shot Liberty Valance", "Branded to Kill"]);
assert.deepEqual(withRewatches(sorted).map((x) => x.title), sorted.map((x) => x.title).reverse());
assert.equal(wrapStats([], log4, "2027", logNumbers(seenIds)).first.title, "Branded to Kill");
// The export's codes are the same numbers, and an entry filed under another spelling counts for the shelf's film.
assert.equal(logNo("lb:hA3DeH"), 1610707205);
assert.deepEqual([...logNumbers({ "letterboxd-watch-7": "Amélie|2001@" + day }, [{ id: "lb:hz7HCn", key: "Tenet|2020", date: "2026-11-29" }, { id: "d:x", key: "Heat|1995", date: day }], () => "Amelie|2001")],
  [["Tenet|2020@2026-11-29", 1609326587], ["Amelie|2001@" + day, 7]]);
assert.deepEqual(ids.map((n) => ({ id: "rss:letterboxd-review-" + n, date: day, status: "posted" })).sort(reviewOrder).map((r) => +r.id.slice(22)), ids.slice().reverse());
assert.deepEqual([{ n: 1, lastWatched: null, lastLogNo: Infinity }, { n: 2, lastWatched: day, lastLogNo: 5 }, { n: 3, lastWatched: day, lastLogNo: 9 }].sort(byLastWatch).map((f) => f.n), [3, 2, 1]);

console.log("\n26 watch provenance checks passed");
