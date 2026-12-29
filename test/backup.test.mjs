import assert from "node:assert/strict";
import { BACKUP_FIELDS, backupSummary, validateBackup } from "../src/data/backup-data.js";

const full = {
  userData: { "Heat|1995": { rating: 5, tags: ["Neo-noir"], copies: [{ format: "4K" }] } },
  added: [{ name: "Nope", year: "2022" }],
  watchLog: { "Heat|1995": [{ date: "2026-12-19", rating: 5 }], "Thief|1981": "2026-12-18" },
  customTags: ["Neo-noir"], programs: [{ id: "p1", a: "Heat|1995", b: "Thief|1981" }], labels: ["Criterion"],
  deck: [{ key: "Heat|1995", added: "2026-12-19" }],
  feelPrefs: { custom: [{ id: "c:1", name: "Propulsive" }], names: {}, hidden: [] },
  seasonPrefs: { custom: [], names: { winter: "Cold" }, hidden: [] },
  reviews: [{ id: "d:1", key: "Heat|1995", date: "2026-12-19", text: "accurate title", status: "draft", rating: 4.5 }],
};

assert.deepEqual(validateBackup(full), full);
assert.deepEqual(backupSummary(full), { films: 2, watches: 2, deck: 1, programs: 1, reviews: 1 });
assert.throws(() => validateBackup({}), /doesn't contain/);
assert.throws(() => validateBackup({ reviews: [{ id: "d:1", key: "Heat|1995", date: "2026-12-19", text: "x", status: "maybe" }] }), /invalid reviews/);
assert.throws(() => validateBackup({ userData: { "Heat|1995": { countries: "US" } } }), /invalid userData/);
assert.throws(() => validateBackup([]), /JSON object/);
assert.throws(() => validateBackup({ added: { invalid: true } }), /invalid added/);
assert.throws(() => validateBackup({ watchLog: { "Heat|1995": [{ rating: 5 }] } }), /invalid watchLog/);
assert.throws(() => validateBackup({ userData: { "Heat|1995": { copies: "4K" } } }), /invalid userData/);

const legacy = validateBackup({ userData: {}, added: [], want: [{ film: "Thief", year: "1981" }], watchLog: { "Heat|1995": "2020-01-01" } });
assert.deepEqual(Object.keys(legacy), BACKUP_FIELDS.filter((key) => ["userData", "added", "watchLog"].includes(key)));   // an old backup's wishlist is ignored
assert.equal(Object.hasOwn(legacy, "deck"), false);
assert.equal(Object.hasOwn(legacy, "feelPrefs"), false);
assert.deepEqual(validateBackup({ userData: { "Heat|1995": { rating: null, match: { genres: null }, copies: [{ id: "legacy", package: "Steelbook" }] } } }).userData["Heat|1995"].rating, null);
assert.throws(() => validateBackup({ added: [{ name: "Heat", year: "1995", directors: "Michael Mann" }] }), /invalid added/);
assert.throws(() => validateBackup({ userData: { "Heat|1995": { copies: [{ label: 123 }] } } }), /invalid userData/);

console.log("\n13 backup assertions passed");
