import { SEED_WANTLIST } from "../wantlist.js";

// Object key order can change after an import/localStorage round trip without changing the data.
const stable = (value) => (Array.isArray(value) ? "[" + value.map(stable).join(",") + "]"
  : value && typeof value === "object" ? "{" + Object.keys(value).sort().map((key) => JSON.stringify(key) + ":" + stable(value[key])).join(",") + "}"
  : JSON.stringify(value) ?? "undefined");
export const seedWishlist = () => SEED_WANTLIST.map((w) => ({ ...w, bought: false }));
const DEFAULT_WANTLIST = stable(seedWishlist());

export function mergeWishlist(wants, list, { addNew = true } = {}) {
  const key = (w) => (w.film + "|" + (w.year || "")).toLowerCase();
  const incoming = new Map(list.map((w) => [key(w), w]));
  const have = new Set(wants.map(key));
  const merged = wants.map((w) => {
    const imp = incoming.get(key(w));
    return imp ? { ...imp, ...Object.fromEntries(Object.entries(w).filter(([, v]) => v !== "" && v != null)) } : w;
  });
  return addNew ? [...list.filter((w) => !have.has(key(w))), ...merged] : merged;
}

// Fresh installs also apply the bundled October imports. Load them only when first connect
// actually needs to distinguish that untouched list from a wishlist-only edit.
export async function hasPersonalDeviceData(d) {
  if (!hasPersonalData({ ...d, want: undefined })) {
    if (!hasPersonalData(d)) return false;
    try {
      const { IMPORTED_WANTS, IMPORT2_PATCH, IMPORT2_ADD } = await import("../imports.js");
      const first = mergeWishlist(seedWishlist(), IMPORTED_WANTS);
      const second = (list) => mergeWishlist(mergeWishlist(list, IMPORT2_PATCH, { addNew: false }), IMPORT2_ADD);
      const actual = stable(d.want);
      return ![first, second(seedWishlist()), second(first)].some((list) => stable(list) === actual);
    } catch { /* if the seed cannot be checked, ask instead of replacing local data */ }
  }
  return true;
}

// Does this sync document contain anything created or changed on this device?
// A fresh install includes the bundled wishlist, so only differences from that seed are personal.
// Used on first connect so a non-empty device is never silently replaced by the cloud.
export const hasPersonalData = (d = {}) => !!(Object.keys(d.userData || {}).length || (d.added || []).length || Object.keys(d.watchLog || {}).length
  || (d.want && stable(d.want) !== DEFAULT_WANTLIST) || (d.customTags || []).length || (d.programs || []).length || (d.labels || []).length
  || (d.deck || []).length || Object.keys(d.pins || {}).length || (d.reviews || []).some((r) => !r.id.startsWith("rss:"))
  || (d.feelPrefs?.custom || []).length || Object.keys(d.feelPrefs?.names || {}).length || (d.feelPrefs?.hidden || []).length
  || (d.seasonPrefs?.custom || []).length || Object.keys(d.seasonPrefs?.names || {}).length || (d.seasonPrefs?.hidden || []).length);
