// Pinned chips: toggling and drag reordering (src/data/pins.js), plus a reorder surviving the three-way merge.
import assert from "node:assert/strict";
import { pinsFor, togglePin, movePins, moveShown, PIN_DEFAULTS } from "../src/data/pins.js";
import { mergeDocs } from "../src/data/merge.js";

assert.deepEqual(pinsFor({}, "library"), PIN_DEFAULTS.library);
// Reordering an untouched screen starts from its defaults.
assert.deepEqual(movePins({}, "library", ["format:DVD", "format:4K", "format:Blu-ray"]).library, ["format:DVD", "format:4K", "format:Blu-ray"]);
// A pin the row hides (its option is gone) keeps its slot; the shown ones take the new order around it.
const p = { tonight: ["a:1", "gone:x", "b:2", "c:3"] };
assert.deepEqual(movePins(p, "tonight", ["c:3", "a:1", "b:2"]).tonight, ["c:3", "gone:x", "a:1", "b:2"]);
assert.deepEqual(moveShown(["a", "gone", "b", "c"], ["c", "a", "b"]), ["c", "gone", "a", "b"]);   // Home's pinned shelves
assert.deepEqual(togglePin(p, "tonight", "a:1").tonight, ["gone:x", "b:2", "c:3"]);
// This device reordered, the other device pinned something new: both stick.
const base = { pins: { library: ["x", "y", "z"] } };
const local = { pins: { library: ["z", "x", "y"] } };
const server = { pins: { library: ["x", "y", "z", "w"] } };
assert.deepEqual(mergeDocs(server, local, base).pins.library, ["z", "x", "y", "w"]);
console.log("pins ok");
