import assert from "node:assert/strict";
import { hasPersonalData } from "../src/data/sync-data.js";

const doc = (overrides = {}) => ({
  userData: {}, added: [], want: [], watchLog: {}, customTags: [], programs: [], labels: [], deck: [],
  feelPrefs: {}, seasonPrefs: {}, ...overrides,
});

assert.equal(hasPersonalData(doc()), false, "an untouched install is not personal data");
assert.equal(hasPersonalData({}), false, "a legacy empty document is not personal data");
assert.equal(hasPersonalData(doc({ deck: [{ key: "Thief|1981", added: "2026-12-18" }] })), true,
  "a deck-only device must not be overwritten on first connect");
assert.equal(hasPersonalData(doc({ want: [{ film: "Heat", year: "1995", bought: false }] })), false,
  "the old wishlist is carried but no longer counts as personal data");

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

console.log("\n16 sync-data checks passed");
