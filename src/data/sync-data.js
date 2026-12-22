// Does this sync document contain anything created or changed on this device?
// Used on first connect so a non-empty device is never silently replaced by the cloud. What the Letterboxd feed
// put here by itself (watches in lbSeen, "rss:" reviews) doesn't count.
import { entriesOf } from "./merge.js";

const unfed = (d) => { const fed = new Set(Object.values(d.lbSeen || {})); return Object.entries(d.watchLog || {}).some(([k, v]) => entriesOf(v).some((e) => !fed.has(k + "@" + e.date))); };
export const hasPersonalData = (d = {}) => !!(Object.keys(d.userData || {}).length || (d.added || []).length || unfed(d)
  || (d.customTags || []).length || (d.programs || []).length || (d.labels || []).length
  || (d.deck || []).length || Object.keys(d.pins || {}).length || Object.keys(d.cop || {}).length || (d.reviews || []).some((r) => !r.id.startsWith("rss:"))
  || (d.feelPrefs?.custom || []).length || Object.keys(d.feelPrefs?.names || {}).length || (d.feelPrefs?.hidden || []).length
  || (d.seasonPrefs?.custom || []).length || Object.keys(d.seasonPrefs?.names || {}).length || (d.seasonPrefs?.hidden || []).length);
