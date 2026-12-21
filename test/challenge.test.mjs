// Cult of Personality 2027: the bundled seed, slot edits, and the `cop` field through merge, backup and first connect.
import assert from "node:assert/strict";
import { createServer } from "vite";

const v = await createServer({ server: { middlewareMode: true }, appType: "custom", logLevel: "silent" });
try {
  const C = await v.ssrLoadModule("/src/data/challenge.js");
  const { mergeDocs } = await v.ssrLoadModule("/src/data/merge.js");
  const { validateBackup, BACKUP_FIELDS, backupSummary } = await v.ssrLoadModule("/src/data/backup-data.js");
  const { hasPersonalData } = await v.ssrLoadModule("/src/data/sync-data.js");
  const seed = (await v.ssrLoadModule("/src/data/bundled/cop2027.json")).default;

  // The seed: 52 people plus the bonus, unique slot ids, every film resolved to TMDB.
  assert.equal(seed.length, 53);
  assert.equal(new Set(seed.map((s) => s.id)).size, 53);
  assert.equal(seed[52].id, "bonus");
  assert.ok(seed.every((s) => Number.isInteger(s.tmdb) && s.title && /^\d{4}$/.test(s.year) && s.person && s.credit));
  assert.equal(seed.find((s) => s.id === "11").year, "1997");   // Friedkin's TV 12 Angry Men, not Lumet's
  assert.equal(seed.find((s) => s.id === "52").year, "2017");   // Spielberg's The Post

  // No stored data: the slots are the seed, nothing done. Seeding writes nothing.
  const fresh = C.copSlots({});
  assert.equal(fresh.length, 53);
  assert.ok(fresh.every((s) => !s.done && s.rating == null && !s.swapped));
  assert.equal(C.copDone({}), 0);

  // Edits: ticking dates the slot, empty values remove fields, an emptied slot disappears.
  let cop = C.patchCop({}, "5", { date: "2027-01-03", rating: 4.5 });
  assert.deepEqual(cop, { 5: { date: "2027-01-03", rating: 4.5 } });
  assert.equal(C.copSlots(cop)[4].done, true);
  assert.equal(C.copDone(cop), 1);
  cop = C.patchCop(cop, "5", { date: null });
  assert.deepEqual(cop, { 5: { rating: 4.5 } });
  cop = C.patchCop(cop, "5", { rating: null, note: "" });
  assert.deepEqual(cop, {});

  // Swapping a film replaces the seed's pick; a chosen poster overrides the film's own; the credit is editable.
  cop = C.patchCop({}, "9", { film: { tmdb: 1, title: "Anthropophagous", year: "1980", poster: "/a.jpg" }, credit: "Writer" });
  const s9 = C.copSlots(cop)[8];
  assert.equal(s9.film.title, "Anthropophagous"); assert.equal(s9.credit, "Writer"); assert.equal(s9.swapped, true);
  assert.equal(C.copSlots(C.patchCop(cop, "9", { poster: "/b.jpg" }))[8].film.poster, "/b.jpg");

  // Grouping by credit: known credits first in a fixed order, typed ones after.
  const groups = C.groupByCredit(C.copSlots(cop)).map((g) => g[0]);
  assert.equal(groups[0], "Actors"); assert.ok(groups.includes("Writer"));
  assert.equal(groups.indexOf("Directors") < groups.indexOf("Composers"), true);

  // Sync: a tick on one device and a note on another both stick; an untick sticks; a fresh device never wipes progress.
  const base = { cop: { 1: { date: "2027-01-01" } } };
  const merged = mergeDocs({ cop: { 1: { date: "2027-01-01", note: "Mifune!" } } }, { cop: { 1: { date: "2027-01-01", rating: 4 }, 2: { date: "2027-01-05" } } }, base);
  assert.deepEqual(merged.cop, { 1: { date: "2027-01-01", note: "Mifune!", rating: 4 }, 2: { date: "2027-01-05" } });
  assert.deepEqual(mergeDocs({ cop: { 1: { date: "2027-01-01" } } }, { cop: {} }, base).cop, {});
  assert.deepEqual(mergeDocs({ cop: { 3: { date: "2027-02-02" } } }, { cop: {} }, null).cop, { 3: { date: "2027-02-02" } });
  assert.deepEqual(mergeDocs({ cop: { 3: { date: "2027-02-02" } } }, {}, null).cop, { 3: { date: "2027-02-02" } });
  assert.equal(hasPersonalData({ cop: {} }), false);
  assert.equal(hasPersonalData({ cop: { 3: { date: "2027-02-02" } } }), true);

  // Backup: the field is exported and validated; older backups without it don't clear it.
  assert.ok(BACKUP_FIELDS.includes("cop"));
  assert.deepEqual(validateBackup({ cop: merged.cop }).cop, merged.cop);
  assert.equal(Object.hasOwn(validateBackup({ deck: [] }), "cop"), false);
  assert.throws(() => validateBackup({ cop: { 1: { date: "Jan 1" } } }), /invalid cop/);
  assert.throws(() => validateBackup({ cop: { 1: { film: { title: "No id" } } } }), /invalid cop/);
  assert.equal(backupSummary({ cop: merged.cop }).cop, 2);
  console.log("challenge ok");
} finally { await v.close(); }
