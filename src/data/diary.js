import { entriesOf } from "./merge.js";

// Letterboxd can correct metadata for the same dated watch, but an adjacent day is a distinct event. Without source
// IDs there is no safe way to decide that a late-night manual log and tomorrow's diary entry are duplicates.
export function reconcileDiaryLog(watchLog, byKey) {
  let changed = false;
  const next = { ...watchLog };
  Object.entries(byKey).forEach(([key, list]) => {
    const letterboxd = new Map(list.map((entry) => [entry.date, entry]));
    const current = entriesOf(watchLog[key]);
    const synced = current.map((entry) => {
      const incoming = letterboxd.get(entry.date);
      if (!incoming) return entry;
      let updated = entry;
      if (incoming.rating != null && incoming.rating !== entry.rating) updated = { ...updated, rating: incoming.rating };
      if (!!incoming.rewatch !== !!entry.rewatch) {
        updated = { ...updated };
        if (incoming.rewatch) updated.rewatch = true; else delete updated.rewatch;
      }
      return updated;
    });
    if (synced.some((entry, index) => entry !== current[index])) { next[key] = synced; changed = true; }
  });
  return changed ? next : watchLog;
}
