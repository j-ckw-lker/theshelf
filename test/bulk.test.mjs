// Editing several films at once: what each edit writes, that it never writes over a described copy, and that undo is exact.
import assert from "node:assert/strict";
import { createServer } from "vite";

const v = await createServer({ server: { middlewareMode: true }, appType: "custom", logLevel: "silent" });
try {
  const { bulkPatches, applyPatches, undoPatches } = await v.ssrLoadModule("/src/data/bulk.js");
  const { deriveFilm } = await v.ssrLoadModule("/src/data/film.js");
  const raw = [{ name: "A", year: "2001" }, { name: "B", year: "2002", edition: "4k steelbook" }, { name: "C", year: "2003" }];
  const films = (data) => raw.map((f) => deriveFilm(f, data, {}));
  const run = (data, kind, value) => { const r = bulkPatches(films(data), kind, value); return { ...r, data: applyPatches(data, r.patches) }; };
  const mine = { copies: [{ id: "x1", format: "DVD", package: [], label: "Arrow Video", note: "" }, { id: "x2", format: "", package: [], label: "", note: "n" }], tags: ["gem"] };
  const start = { "C|2003": mine };

  let r = run(start, "format", "Blu-ray");
  assert.deepEqual(Object.keys(r.patches), ["A|2001", "C|2003"], "B already has a format");
  assert.equal(r.data["A|2001"].copies.length, 1);
  assert.deepEqual(r.data["C|2003"].copies.map((c) => c.format), ["DVD", "Blu-ray"], "only the blank one is filled");
  r = run(start, "label", "Criterion");
  assert.deepEqual(r.data["C|2003"].copies.map((c) => c.label), ["Arrow Video", "Criterion"]);
  assert.equal(r.data["B|2002"].copies[0].format, "4K", "what the Letterboxd note said is kept");
  assert.deepEqual(r.data["B|2002"].copies[0].package, ["Steelbook"]);

  r = run(start, "tag", "gem");
  assert.deepEqual([r.off, Object.keys(r.patches)], [false, ["A|2001", "B|2002"]]);
  const again = run(r.data, "tag", "gem");
  assert.ok(again.off && films(again.data).every((f) => !f.rawTags.length), "on them all: takes it off them all");
  for (const kind of ["feel", "season"]) assert.ok(films(run({}, kind, "x1").data).every((f) => (kind === "feel" ? f.themesAdd : f.seasons).includes("x1")));
  assert.deepEqual(Object.keys(run({ "A|2001": { digital: "4K" } }, "digital", null).patches), ["A|2001"], "none already: nothing to write");

  const back = undoPatches(r.data, r.patches, start);
  assert.deepEqual(JSON.parse(JSON.stringify(back)), { "A|2001": {}, "B|2002": {}, "C|2003": mine });
  const later = undoPatches({ ...r.data, "A|2001": { tags: ["gem", "sell"], note: "hi" } }, r.patches, start);
  assert.deepEqual(later["A|2001"], { tags: ["gem", "sell"], note: "hi" }, "a change you made since stays");
  console.log("bulk ok");
} finally { await v.close(); }
