// Run with: npm test
import assert from "node:assert/strict";
import { combineReviews, leadReview, canPin } from "../src/data/reviews.js";
import { mergeDocs } from "../src/data/merge.js";

let n = 0;
const t = (name, fn) => { fn(); n++; console.log("ok  " + name); };
const doc = (o = {}) => ({ userData: {}, watchLog: {}, added: [], customTags: [], programs: [], labels: [], deck: [], reviews: [], feelPrefs: {}, seasonPrefs: {}, ...o });

t("no base (first connect): plain union, this device wins on the same thing", () => {
  const m = mergeDocs(doc({ customTags: ["a"], userData: { "X|1": { note: "cloud" } } }), doc({ customTags: ["b"], userData: { "X|1": { note: "phone" } } }));
  assert.deepEqual(m.customTags.sort(), ["a", "b"]);
  assert.equal(m.userData["X|1"].note, "phone");
});
t("deleted on this device stays deleted (double feature, tag, deck)", () => {
  const base = doc({ programs: [{ id: "p1", a: "Heat|1995", b: "Thief|1981" }], customTags: ["B&W"], deck: [{ key: "Thief|1981" }] });
  const cloud = doc({ programs: [{ id: "p1", a: "Heat|1995", b: "Thief|1981" }, { id: "p2", a: "Ran|1985", b: "Kagemusha|1980" }], customTags: ["B&W"], deck: [{ key: "Thief|1981" }] });
  const phone = doc({ programs: [], customTags: [], deck: [] });
  const m = mergeDocs(cloud, phone, base);
  assert.deepEqual(m.programs.map((p) => p.id), ["p2"]); // the cloud's new add survives, the deletion sticks
  assert.deepEqual(m.customTags, []);
  assert.deepEqual(m.deck, []);
});
t("deleted on the other device stays deleted", () => {
  const base = doc({ added: [{ name: "Tenet", year: "2020" }], labels: ["Steelbook"] });
  const cloud = doc({ added: [], labels: [] });
  const phone = doc({ added: [{ name: "Tenet", year: "2020" }, { name: "Nope", year: "2022" }], labels: ["Steelbook"] });
  const m = mergeDocs(cloud, phone, base);
  assert.deepEqual(m.added.map((f) => f.name), ["Nope"]);
  assert.deepEqual(m.labels, []);
});
t("an unlogged watch stays unlogged; a new one from elsewhere is kept", () => {
  const base = doc({ watchLog: { "Heat|1995": [{ date: "2026-12-01" }] } });
  const cloud = doc({ watchLog: { "Heat|1995": [{ date: "2026-12-01" }, { date: "2026-12-10" }] } });
  const phone = doc({ watchLog: {} });
  const m = mergeDocs(cloud, phone, base);
  assert.deepEqual(m.watchLog["Heat|1995"].map((e) => e.date), ["2026-12-10"]);
});
t("a cleared note stays cleared, an edit from elsewhere to another field is kept", () => {
  const base = doc({ userData: { "Heat|1995": { note: "lent to Sam", rating: 4 } } });
  const cloud = doc({ userData: { "Heat|1995": { note: "lent to Sam", rating: 5 } } });
  const phone = doc({ userData: { "Heat|1995": { rating: 4 } } });
  const m = mergeDocs(cloud, phone, base);
  assert.equal("note" in m.userData["Heat|1995"], false);
  assert.equal(m.userData["Heat|1995"].rating, 5); // only the cloud changed it: the cloud's edit is kept
});
t("a field both devices changed: this device wins", () => {
  const base = doc({ userData: { "Heat|1995": { rating: 3 } } });
  const m = mergeDocs(doc({ userData: { "Heat|1995": { rating: 5 } } }), doc({ userData: { "Heat|1995": { rating: 4 } } }), base);
  assert.equal(m.userData["Heat|1995"].rating, 4);
});
t("other device's edits to untouched films and fields survive this device's own edits", () => {
  const base = doc({ userData: { "Heat|1995": { rating: 3, tags: ["Noir"] }, "Ran|1985": { note: "x" } } });
  const cloud = doc({ userData: { "Heat|1995": { rating: 5, tags: ["Noir"] }, "Ran|1985": { note: "x" } } });
  const phone = doc({ userData: { "Heat|1995": { rating: 3, tags: ["Noir"] }, "Ran|1985": { note: "lent" } } });
  const m = mergeDocs(cloud, phone, base);
  assert.equal(m.userData["Heat|1995"].rating, 5);
  assert.equal(m.userData["Ran|1985"].note, "lent");
});
t("key order doesn't count as a change", () => {
  const base = doc({ userData: { "Heat|1995": { copies: [{ f: "4K", l: "Arrow" }] } } });
  const cloud = doc({ userData: { "Heat|1995": { copies: [{ f: "4K", l: "Criterion" }] } } });
  const phone = doc({ userData: { "Heat|1995": { copies: [{ l: "Arrow", f: "4K" }] } } });
  assert.equal(mergeDocs(cloud, phone, base).userData["Heat|1995"].copies[0].l, "Criterion");
});
t("an edited double feature and watch rating from elsewhere are kept", () => {
  const base = doc({ programs: [{ id: "p1", a: "Heat|1995", b: "Thief|1981", note: "old" }], watchLog: { "Heat|1995": [{ date: "2026-12-01", rating: 3 }] } });
  const cloud = doc({ programs: [{ id: "p1", a: "Heat|1995", b: "Thief|1981", note: "new" }], watchLog: { "Heat|1995": [{ date: "2026-12-01", rating: 4.5 }] } });
  const phone = doc({ programs: [{ id: "p1", a: "Heat|1995", b: "Thief|1981", note: "old" }, { id: "p2", a: "Ran|1985", b: "Kagemusha|1980" }], watchLog: { "Heat|1995": [{ date: "2026-12-01", rating: 3 }] } });
  const m = mergeDocs(cloud, phone, base);
  assert.equal(m.programs.find((p) => p.id === "p1").note, "new");
  assert.equal(m.programs.length, 2);
  assert.equal(m.watchLog["Heat|1995"][0].rating, 4.5);
});
t("renames and hidden lists: whichever side changed wins", () => {
  const base = doc({ feelPrefs: { custom: [], names: { a: "A" }, hidden: ["x"] } });
  const cloud = doc({ feelPrefs: { custom: [], names: { a: "Cloud A" }, hidden: ["x", "y"] } });
  const phone = doc({ feelPrefs: { custom: [], names: { a: "A" }, hidden: ["x"] } });
  const m = mergeDocs(cloud, phone, base);
  assert.equal(m.feelPrefs.names.a, "Cloud A");
  assert.deepEqual(m.feelPrefs.hidden, ["x", "y"]);
  const restored = mergeDocs(cloud, doc({ feelPrefs: { custom: [], names: { a: "A" }, hidden: [] } }), base);
  assert.deepEqual(restored.feelPrefs.hidden, []);
});
t("no base: identical behaviour to before (this device wins every tie)", () => {
  const m = mergeDocs(doc({ programs: [{ id: "p1", a: "A|1", b: "B|2", note: "cloud" }], userData: { "X|1": { rating: 5, note: "c" } } }),
    doc({ programs: [{ id: "p1", a: "A|1", b: "B|2", note: "phone" }], userData: { "X|1": { rating: 4 } } }));
  assert.equal(m.programs[0].note, "phone");
  assert.deepEqual(m.userData["X|1"], { rating: 4, note: "c" });
});
t("custom feels: a deleted one stays gone", () => {
  const base = doc({ feelPrefs: { custom: [{ id: "c1" }], names: { a: "A" }, hidden: [] } });
  const m = mergeDocs(doc({ feelPrefs: { custom: [{ id: "c1" }], names: { a: "A" } } }), doc({ feelPrefs: { custom: [], names: {} } }), base);
  assert.deepEqual(m.feelPrefs.custom, []);
  assert.deepEqual(m.feelPrefs.names, {});
});
t("deck reordered on this device keeps this device's order; server order otherwise", () => {
  const base = doc({ deck: [{ key: "A" }, { key: "B" }, { key: "C" }] });
  const cloud = doc({ deck: [{ key: "A" }, { key: "B" }, { key: "C" }, { key: "D" }] });
  const phone = doc({ deck: [{ key: "C" }, { key: "A" }, { key: "B" }] });
  assert.deepEqual(mergeDocs(cloud, phone, base).deck.map((d) => d.key), ["C", "A", "B", "D"]);
  const untouched = doc({ deck: [{ key: "A" }, { key: "B" }, { key: "C" }, { key: "E" }] });
  const cloud2 = doc({ deck: [{ key: "B" }, { key: "A" }, { key: "C" }] });
  assert.deepEqual(mergeDocs(cloud2, untouched, base).deck.map((d) => d.key), ["B", "A", "C", "E"]);
});
t("independent edits to different physical copies are both kept", () => {
  const base = doc({ userData: { "Heat|1995": { copies: [{ id: "c1", format: "4K", label: "Warner" }, { id: "c2", format: "Blu-ray", note: "" }] } } });
  const cloud = doc({ userData: { "Heat|1995": { copies: [{ id: "c1", format: "4K", label: "Criterion" }, { id: "c2", format: "Blu-ray", note: "" }] } } });
  const phone = doc({ userData: { "Heat|1995": { copies: [{ id: "c1", format: "4K", label: "Warner" }, { id: "c2", format: "Blu-ray", note: "OOP" }] } } });
  const copies = mergeDocs(cloud, phone, base).userData["Heat|1995"].copies;
  assert.equal(copies.find((c) => c.id === "c1").label, "Criterion");
  assert.equal(copies.find((c) => c.id === "c2").note, "OOP");
});
t("independent fields on one physical copy merge; copy deletion still wins", () => {
  const base = doc({ userData: { "Heat|1995": { copies: [{ id: "c1", format: "4K", label: "Warner", note: "" }, { id: "c2", format: "Blu-ray" }] } } });
  const cloud = doc({ userData: { "Heat|1995": { copies: [{ id: "c1", format: "4K", label: "Criterion", note: "" }, { id: "c2", format: "Blu-ray" }, { id: "c3", format: "DVD" }] } } });
  const phone = doc({ userData: { "Heat|1995": { copies: [{ id: "c1", format: "4K", label: "Warner", note: "OOP" }] } } });
  const copies = mergeDocs(cloud, phone, base).userData["Heat|1995"].copies;
  assert.deepEqual(copies.map((c) => c.id), ["c1", "c3"]);
  assert.deepEqual(copies[0], { id: "c1", format: "4K", label: "Criterion", note: "OOP" });
});
t("tag additions from both devices survive while a deletion stays deleted", () => {
  const base = doc({ userData: { "Heat|1995": { tags: ["Neo-noir", "Sell"] } } });
  const cloud = doc({ userData: { "Heat|1995": { tags: ["Neo-noir", "4K"] } } });
  const phone = doc({ userData: { "Heat|1995": { tags: ["Neo-noir", "Sell", "Favorite"] } } });
  assert.deepEqual(mergeDocs(cloud, phone, base).userData["Heat|1995"].tags, ["Neo-noir", "4K", "Favorite"]);
});
t("legacy copies without stable IDs keep the safe whole-list rule", () => {
  const base = doc({ userData: { "Heat|1995": { copies: [{ format: "4K", label: "Warner" }] } } });
  const cloud = doc({ userData: { "Heat|1995": { copies: [{ format: "4K", label: "Criterion" }] } } });
  const phone = doc({ userData: { "Heat|1995": { copies: [{ format: "4K", label: "Warner", note: "OOP" }] } } });
  assert.deepEqual(mergeDocs(cloud, phone, base).userData["Heat|1995"].copies, phone.userData["Heat|1995"].copies);
});

t("review drafts: edit on one side wins, deleting a draft sticks", () => {
  const d = (text) => ({ id: "d:1", key: "Heat|1995", date: "2026-12-19", text, status: "draft" });
  const base = doc({ reviews: [d("first")] });
  assert.deepEqual(mergeDocs(doc({ reviews: [d("edited on ipad")] }), base, base).reviews, [d("edited on ipad")]);
  assert.deepEqual(mergeDocs(doc({ reviews: [d("first")] }), doc({ reviews: [] }), base).reviews, []);
});

t("pinned review: leads its film by day, whatever id that review has now; drafts never lead; unpinning sticks through a sync", () => {
  const r = (id, date, status = "posted") => ({ id, key: "Heat|1995", date, text: "x", status });
  const list = [r("d:1", "2026-12-20", "draft"), r("lb:b", "2026-12-01"), r("lb:a", "2020-01-01")];
  assert.deepEqual([null, "2020-01-01", "2026-12-20", "1999-01-01"].map((d) => leadReview(list, d).id), ["lb:b", "lb:a", "lb:b", "lb:b"]);
  assert.equal(leadReview([list[0]], null), undefined);
  assert.deepEqual([canPin({}, list, list[2]), canPin({}, list, list[0]), canPin({}, [list[2]], list[2]), canPin({ pinnedReview: "2020-01-01" }, [list[2]], list[2]), canPin({ notOwned: true }, list, list[2])], [true, false, false, true, false]);
  const on = doc({ userData: { "Heat|1995": { note: "n", pinnedReview: "2020-01-01" } } }), off = doc({ userData: { "Heat|1995": { note: "n" } } });
  assert.deepEqual(mergeDocs(on, off, on).userData, off.userData);
  assert.deepEqual(mergeDocs(on, off, off).userData, on.userData);
});

t("bundled reviews: real Letterboxd review replaces a draft marked posted, feed copy gives way to the export", () => {
  const lb = [{ id: "lb:A", key: "Heat|1995", date: "2023-09-24", text: "accurate title", status: "posted" }];
  const mine = [
    { id: "d:1", key: "Heat|1995", date: "2023-09-24", text: "accurate title", status: "posted" },
    { id: "rss:x", key: "Heat|1995", date: "2023-09-24", text: "accurate title", status: "posted" },
    { id: "rss:y", key: "Thief|1981", date: "2026-12-01", text: "new", status: "posted" },
    { id: "d:2", key: "Thief|1981", date: "2026-12-01", text: "new", status: "posted" },
    { id: "d:3", key: "Ran|1985", date: "2026-12-02", text: "half done", status: "draft" },
  ];
  assert.deepEqual(combineReviews(lb, mine).map((r) => r.id), ["lb:A", "rss:y", "d:3"]);
});

t("pinned chips: a screen still on its defaults never undoes the other device's pins", () => {
  const pins = ["format:4K", "decade:1970", "label:Arrow"];
  assert.deepEqual(mergeDocs(doc({ pins: { library: pins } }), doc({ pins: {} }), doc()).pins, { library: pins });
  assert.deepEqual(mergeDocs(doc(), doc({ pins: { library: pins } })).pins, { library: pins });
  assert.deepEqual(mergeDocs(doc(), doc()).pins, {});
  // Pin on one, unpin on the other: both stick. Screens merge independently.
  const base = doc({ pins: { library: ["format:4K", "format:DVD"] } });
  const m = mergeDocs(doc({ pins: { library: ["format:4K", "format:DVD", "decade:1970"] } }), doc({ pins: { library: ["format:4K"], tonight: ["comfort"] } }), base);
  assert.deepEqual(m.pins, { library: ["format:4K", "decade:1970"], tonight: ["comfort"] });
});

console.log(`\n${n} passed`);
