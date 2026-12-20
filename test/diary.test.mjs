import assert from "node:assert/strict";
import { reconcileDiaryLog } from "../src/data/diary.js";

const local = { "Heat|1995": [{ date: "2026-12-16" }, { date: "2026-12-17", rating: 3 }] };
const adjacent = reconcileDiaryLog(local, { "Heat|1995": [{ date: "2026-12-17", rating: 4.5, rewatch: true }] });
assert.deepEqual(adjacent["Heat|1995"], [{ date: "2026-12-16" }, { date: "2026-12-17", rating: 4.5, rewatch: true }],
  "a genuine consecutive-day rewatch survives while the exact diary entry updates");

const unchanged = { "Heat|1995": [{ date: "2026-12-16", rating: 4 }] };
assert.equal(reconcileDiaryLog(unchanged, { "Heat|1995": [{ date: "2026-12-17", rating: 4 }] }), unchanged,
  "an adjacent Letterboxd entry does not mutate the existing log");

const cleared = reconcileDiaryLog({ "Heat|1995": [{ date: "2026-12-17", rating: 4, rewatch: true }] },
  { "Heat|1995": [{ date: "2026-12-17", rating: null, rewatch: false }] });
assert.deepEqual(cleared["Heat|1995"], [{ date: "2026-12-17", rating: 4 }],
  "Letterboxd can clear the rewatch flag without erasing a local rating when its rating is blank");

console.log("\n3 diary reconciliation checks passed");
