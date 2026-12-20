// Does this sync document contain anything created or changed on this device?
// Used on first connect so a non-empty device is never silently replaced by the cloud.
// The old wishlist (`want`) is carried but no longer counts: nothing in the app shows it.
export const hasPersonalData = (d = {}) => !!(Object.keys(d.userData || {}).length || (d.added || []).length || Object.keys(d.watchLog || {}).length
  || (d.customTags || []).length || (d.programs || []).length || (d.labels || []).length
  || (d.deck || []).length || Object.keys(d.pins || {}).length || (d.reviews || []).some((r) => !r.id.startsWith("rss:"))
  || (d.feelPrefs?.custom || []).length || Object.keys(d.feelPrefs?.names || {}).length || (d.feelPrefs?.hidden || []).length
  || (d.seasonPrefs?.custom || []).length || Object.keys(d.seasonPrefs?.names || {}).length || (d.seasonPrefs?.hidden || []).length);
