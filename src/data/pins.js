// Pinned chips: filters you keep one tap away on a screen. One synced store for every screen that has a pin row
// (useData's `pins`: { library: ["format:4K", ...], tonight: [...] }), each list in pin order.
// A screen with no list yet shows its defaults, and sync leaves it alone, so an untouched device never undoes your pins.
export const PIN_DEFAULTS = {
  library: ["format:4K", "format:Blu-ray", "format:DVD"], // "group:option" from the Library's filter groups
  tonight: ["length:u100", "mood:comfort", "seen:never"], // "group:option" from Tonight's filters (shelves.js makeFilters)
};
// A few get shorter names on the row than in the sheet.
const PIN_NAMES = { tonight: { "length:u100": "100 min", "seen:never": "Unseen" } };
export const pinKey = (group, option) => group + ":" + option;
// Holding a chip in a filter sheet reads its data-pin, and every screen with pins listens: Library's chips carry the bare
// key, Tonight's carry "tonight/<key>", so neither screen can pin the other's chip. The pinned rows themselves are
// data-reorder rows (components/PinRow.jsx): hold and drag to reorder, hold and let go to unpin.
export const pinData = (surface, key) => (surface === "library" ? key : surface + "/" + key);
export const pinsFor = (pins, surface) => pins?.[surface] || PIN_DEFAULTS[surface] || [];
// A pin's filter in a screen's groups ([group, name, [[option, label, test], …]]), as [group, option, label]; null once that option is gone.
export const pinnedOption = (surface, groups, key) => {
  const i = key.indexOf(":"), g = key.slice(0, i), k = key.slice(i + 1);
  const o = groups.find((x) => x[0] === g)?.[2].find((x) => x[0] === k);
  return o ? [g, k, PIN_NAMES[surface]?.[key] || o[1]] : null;
};
export const pinnedOptions = (surface, groups, pins) => pinsFor(pins, surface).map((key) => pinnedOption(surface, groups, key)).filter(Boolean);
// Next pins after tapping `key` on `surface`: unpinned → added at the end, pinned → removed.
export const togglePin = (pins, surface, key) => {
  const cur = pinsFor(pins, surface);
  return { ...pins, [surface]: cur.includes(key) ? cur.filter((k) => k !== key) : [...cur, key] };
};
// A pinned list after dragging what it shows into a new `order`; pins it can't show right now keep their place.
// Home's pinned shelves (a plain list, Home.jsx) use it too.
export const moveShown = (list, order) => {
  const shown = new Set(order);
  let i = 0;
  return list.map((k) => (shown.has(k) ? order[i++] : k));
};
export const movePins = (pins, surface, order) => ({ ...pins, [surface]: moveShown(pinsFor(pins, surface), order) });
