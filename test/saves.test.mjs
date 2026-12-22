// A save the device refuses is kept, reported once, and goes in as soon as storage works again.
import assert from "node:assert/strict";

const mem = new Map();
let full = false;
globalThis.localStorage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => { if (full) throw new Error("QuotaExceededError"); mem.set(k, v); } };
const { save, saved, hasUnsaved, onUnsaved, retrySaves } = await import("../src/data/saves.js");
let told = 0;
onUnsaved(() => told++);

save("a", "1");
assert.deepEqual([mem.get("a"), hasUnsaved(), told], ["1", false, 0]);
full = true;
save("a", "2"); save("b", "x"); save("a", "3");
assert.deepEqual([mem.get("a"), saved("a"), saved("b"), hasUnsaved(), told], ["1", "3", "x", true, 1], "kept in memory, old copy intact, told once");
retrySaves();
assert.deepEqual([hasUnsaved(), told], [true, 1], "still full: still unsaved");
full = false;
save("c", "y");
assert.deepEqual([mem.get("a"), mem.get("b"), mem.get("c"), hasUnsaved(), told], ["3", "x", "y", false, 2], "the next good save brings the rest along");
console.log("saves ok");
