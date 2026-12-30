// On deck: films you might watch next, in your order.
//   [{ key, added, tonight?, seen? }]
// A film stays until you take it off, or it has a watch from the day it went on deck or later; never for its age. That's
// read from its watches, so it holds however one arrives: logged here, Letterboxd, a diary import, another device, the
// challenge. `seen` is for a film put back on deck the day you watched it: the watch already counted then.
import { todayISO } from "../lib.js";
import { copWatches } from "./challenge.js";

// film -> the date you last watched it, or "".
export function lastWatchOf(cop) {
  const ticked = copWatches(cop);
  return (f) => [...f.views, ticked.get(Number(f.tmdb)) || ""].reduce((a, b) => (b > a ? b : a), "");
}

export const deckItem = (key, lastWatch = "", today = todayISO()) => ({ key, added: today, ...(lastWatch >= today ? { seen: lastWatch } : {}) });

export function liveDeck(deck, byKey, lastWatch) {
  return deck.filter((x) => {
    const f = byKey.get(x.key);
    if (!f) return false;
    const last = lastWatch(f);
    return last < x.added || last <= (x.seen || "");
  });
}
