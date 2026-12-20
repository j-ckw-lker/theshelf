// Pinned chips: filters you keep one tap away on a screen. One synced store for every screen that has a pin row
// (useData's `pins`: { library: ["format:4K", ...], tonight: [...] }), each list in pin order.
// A screen with no list yet shows its defaults, and sync leaves it alone, so an untouched device never undoes your pins.
export const PIN_DEFAULTS = {
  library: ["format:4K", "format:Blu-ray", "format:DVD"], // "group:option" from the Library's filter groups
  tonight: ["length:u100", "mood:comfort", "seen:never"], // "group:option" from Tonight's filters (shelves.js makeFilters)
};
// Holding a chip reads its data-pin, and every screen with pins listens: Library's chips carry the bare key, Tonight's
// carry "tonight/<key>", so neither screen can pin the other's chip.
export const pinsFor = (pins, surface) => pins?.[surface] || PIN_DEFAULTS[surface] || [];
// Next pins after tapping `key` on `surface`: unpinned → added at the end, pinned → removed.
export const togglePin = (pins, surface, key) => {
  const cur = pinsFor(pins, surface);
  return { ...pins, [surface]: cur.includes(key) ? cur.filter((k) => k !== key) : [...cur, key] };
};
