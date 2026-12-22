// Bundled films whose title or year was corrected. Everything you save is filed under "name|year", so it moves to the new key.
import { fkey } from "../lib.js";
import { entriesOf } from "./merge.js";

const RENAMED = { "Dawn of the Dead|1978": "Dawn of the Dead|2004" }; // the disc is the 2004 remake

// Left alone: a film you removed, and one you've since added yourself (then the old key is a film you own).
export const pendingRenames = (D, renamed = RENAMED) => Object.entries(renamed)
  .filter(([from]) => !D.userData[from]?.removed && !D.added.some((f) => fkey(f) === from));

const rekey = (fields) => (list, from, to) => (list.some((x) => fields.some((k) => x[k] === from))
  ? list.map((x) => ({ ...x, ...Object.fromEntries(fields.filter((k) => x[k] === from).map((k) => [k, to])) })) : list);

// One per kind of stored data: (value, from, to) -> the value with the old key moved, or the same value if it isn't there.
export const MOVE = {
  // The new key's own settings win. Artwork picked for the wrong film stays behind, unless its match was already fixed.
  userData: (d, from, to) => {
    if (!d[from]) return d;
    const { [from]: u, ...rest } = d;
    const { poster, backdrop, backdropPos, logo, ...kept } = u;
    return { ...rest, [to]: { ...(u.match ? u : kept), ...rest[to] } };
  },
  watchLog: (w, from, to) => {
    if (!w[from]) return w;
    const { [from]: old, ...rest } = w;
    const days = new Map([...entriesOf(old), ...entriesOf(rest[to])].map((e) => [e.date, e]));
    return { ...rest, [to]: [...days.values()].sort((a, b) => a.date.localeCompare(b.date)) };
  },
  deck: (d, from, to) => (d.some((x) => x.key === from) && d.some((x) => x.key === to) ? d.filter((x) => x.key !== from) : rekey(["key"])(d, from, to)),
  programs: rekey(["a", "b"]),
  reviews: rekey(["key"]),
};
