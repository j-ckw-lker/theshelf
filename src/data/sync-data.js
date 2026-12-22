// Does this sync document contain anything created or changed on this device?
// Used on first connect so a non-empty device is never silently replaced by the cloud. `fromFeed` ("film@date"): watches the
// Letterboxd feed put here by itself, which don't count, like its reviews.
import { entriesOf } from "./merge.js";

export const hasPersonalData = (d = {}, fromFeed = new Set()) => !!(Object.keys(d.userData || {}).length || (d.added || []).length || Object.entries(d.watchLog || {}).some(([k, v]) => entriesOf(v).some((e) => !fromFeed.has(k + "@" + e.date)))
  || (d.customTags || []).length || (d.programs || []).length || (d.labels || []).length
  || (d.deck || []).length || Object.keys(d.pins || {}).length || Object.keys(d.cop || {}).length || (d.reviews || []).some((r) => !r.id.startsWith("rss:"))
  || (d.feelPrefs?.custom || []).length || Object.keys(d.feelPrefs?.names || {}).length || (d.feelPrefs?.hidden || []).length
  || (d.seasonPrefs?.custom || []).length || Object.keys(d.seasonPrefs?.names || {}).length || (d.seasonPrefs?.hidden || []).length);
