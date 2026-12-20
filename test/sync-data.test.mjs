import assert from "node:assert/strict";
import { hasPersonalData, hasPersonalDeviceData, mergeWishlist, seedWishlist } from "../src/data/sync-data.js";
import { IMPORTED_WANTS, IMPORT2_PATCH, IMPORT2_ADD } from "../src/imports.js";
import { SEED_WANTLIST } from "../src/wantlist.js";

const seedWant = () => SEED_WANTLIST.map((w) => ({ ...w, bought: false }));
const doc = (overrides = {}) => ({
  userData: {}, added: [], want: seedWant(), watchLog: {}, customTags: [], programs: [], labels: [], deck: [],
  feelPrefs: {}, seasonPrefs: {}, ...overrides,
});

assert.equal(hasPersonalData(doc()), false, "an untouched install is not personal data");
assert.equal(hasPersonalData({}), false, "a legacy empty document is not personal data");
assert.equal(hasPersonalData(doc({ deck: [{ key: "Thief|1981", added: "2026-12-18" }] })), true,
  "a deck-only device must not be overwritten on first connect");
assert.equal(hasPersonalData(doc({ want: [...seedWant(), { film: "Heat", year: "1995", bought: false }] })), true,
  "a wishlist-only device must not be overwritten on first connect");
assert.equal(hasPersonalData(doc({ want: seedWant().slice(1) })), true,
  "removing a bundled wishlist item is a personal edit");
assert.equal(hasPersonalData(doc({ want: seedWant().map((w, i) => i ? w : { ...w, note: "Wait for a sale" }) })), true,
  "editing a bundled wishlist item is a personal edit");
assert.equal(hasPersonalData(doc({ want: [...seedWant()].reverse() })), true,
  "reordering the wishlist is a personal edit");
assert.equal(hasPersonalData(doc({ want: seedWant().map((w) => ({ bought: w.bought, ...w })) })), false,
  "object key order alone is not a personal edit");

const independentlyPersonal = [
  { userData: { "Heat|1995": { rating: 5 } } },
  { added: [{ name: "Heat", year: "1995" }] },
  { watchLog: { "Heat|1995": [{ date: "2026-12-19" }] } },
  { customTags: ["Neo-noir"] },
  { programs: [{ id: "criterion-2026" }] },
  { labels: ["Criterion"] },
  { feelPrefs: { custom: [{ id: "c:1", name: "Propulsive" }] } },
  { feelPrefs: { names: { dark: "Bleak" } } },
  { feelPrefs: { hidden: ["fun"] } },
  { seasonPrefs: { custom: [{ id: "s:1", name: "Mardi Gras" }] } },
  { seasonPrefs: { names: { summer: "Summer movies" } } },
  { seasonPrefs: { hidden: ["winter"] } },
];
independentlyPersonal.forEach((field, index) => assert.equal(hasPersonalData(doc(field)), true,
  `synced personal field ${index + 1} is detected independently`));

const first = mergeWishlist(seedWishlist(), IMPORTED_WANTS);
const imported = mergeWishlist(mergeWishlist(first, IMPORT2_PATCH, { addNew: false }), IMPORT2_ADD);
assert.equal(await hasPersonalDeviceData(doc({ want: first })), false);
assert.equal(await hasPersonalDeviceData(doc({ want: imported })), false);
assert.equal(await hasPersonalDeviceData(doc({ want: imported.slice(1) })), true);
assert.equal(await hasPersonalDeviceData(doc({ want: imported, deck: [{ key: "Thief|1981" }] })), true);
console.log("\n24 sync-data checks passed");
