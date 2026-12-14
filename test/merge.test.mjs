// Run with: npm test
import assert from "node:assert/strict";
import { mergeDocs } from "../src/merge.js";

let n = 0;
const t = (name, fn) => { fn(); n++; console.log("ok  " + name); };
const doc = (o = {}) => ({ userData: {}, watchLog: {}, added: [], customTags: [], programs: [], want: [], labels: [], deck: [], feelPrefs: {}, seasonPrefs: {}, ...o });

t("no base (first connect): plain union, this device wins on the same thing", () => {
  const m = mergeDocs(doc({ customTags: ["a"], userData: { "X|1": { note: "cloud" } } }), doc({ customTags: ["b"], userData: { "X|1": { note: "phone" } } }));
  assert.deepEqual(m.customTags.sort(), ["a", "b"]);
  assert.equal(m.userData["X|1"].note, "phone");
});
t("deleted on this device stays deleted (wishlist, tag, deck)", () => {
  const base = doc({ want: [{ film: "Heat", year: "1995" }], customTags: ["B&W"], deck: [{ key: "Thief|1981" }] });
  const cloud = doc({ want: [{ film: "Heat", year: "1995" }, { film: "Ran", year: "1985" }], customTags: ["B&W"], deck: [{ key: "Thief|1981" }] });
  const phone = doc({ want: [], customTags: [], deck: [] });
  const m = mergeDocs(cloud, phone, base);
  assert.deepEqual(m.want.map((w) => w.film), ["Ran"]); // the cloud's new add survives, the deletion sticks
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
  assert.equal(m.userData["Heat|1995"].rating, 4); // both had it: this device wins
});
t("custom feels: a deleted one stays gone", () => {
  const base = doc({ feelPrefs: { custom: [{ id: "c1" }], names: { a: "A" }, hidden: [] } });
  const m = mergeDocs(doc({ feelPrefs: { custom: [{ id: "c1" }], names: { a: "A" } } }), doc({ feelPrefs: { custom: [], names: {} } }), base);
  assert.deepEqual(m.feelPrefs.custom, []);
  assert.deepEqual(m.feelPrefs.names, {});
});
console.log(`\n${n} passed`);
