import { SEED_WANTLIST } from "./wantlist.js";

// Object key order can change after an import/localStorage round trip without changing the data.
const stable = (value) => (Array.isArray(value) ? "[" + value.map(stable).join(",") + "]"
  : value && typeof value === "object" ? "{" + Object.keys(value).sort().map((key) => JSON.stringify(key) + ":" + stable(value[key])).join(",") + "}"
  : JSON.stringify(value) ?? "undefined");
const DEFAULT_WANTLIST = stable(SEED_WANTLIST.map((w) => ({ ...w, bought: false })));

// Does this sync document contain anything created or changed on this device?
// A fresh install includes the bundled wishlist, so only differences from that seed are personal.
// Used on first connect so a non-empty device is never silently replaced by the cloud.
export const hasPersonalData = (d = {}) => !!(Object.keys(d.userData || {}).length || (d.added || []).length || Object.keys(d.watchLog || {}).length
  || (d.want && stable(d.want) !== DEFAULT_WANTLIST) || (d.customTags || []).length || (d.programs || []).length || (d.labels || []).length
  || (d.deck || []).length
  || (d.feelPrefs?.custom || []).length || Object.keys(d.feelPrefs?.names || {}).length || (d.feelPrefs?.hidden || []).length
  || (d.seasonPrefs?.custom || []).length || Object.keys(d.seasonPrefs?.names || {}).length || (d.seasonPrefs?.hidden || []).length);
