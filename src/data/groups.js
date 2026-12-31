// Feels and Seasons are the same kind of thing: built-ins you can rename or remove (films keep them quietly), plus your own.
// One stored value each (useData's feelPrefs and seasonPrefs): { custom: [{ id, name }], names: { id: name }, hidden: [id] }.
import { newId } from "../lib.js";

export const NO_GROUP_CFG = { custom: [], names: {}, hidden: [] };
// The ones in use, as [id, name]: built-ins that aren't removed (under your name for them), then yours.
export const groupList = (built, cfg = NO_GROUP_CFG) => [
  ...built.filter(([id]) => !(cfg.hidden || []).includes(id)).map(([id, title]) => [id, (cfg.names || {})[id] || title]),
  ...(cfg.custom || []).map((c) => [c.id, c.name]),
];

// The edits, for one group's stored value. Your own get `prefix` ids; `forget(id)` takes a deleted one off every film.
export function groupEdits({ built, prefix, prefs, setPrefs, forget }) {
  const patch = (fn) => setPrefs((p) => ({ ...NO_GROUP_CFG, ...p, ...fn(p) }));
  return {
    // Returns the new one's id, or the id of the one already called that (a removed built-in included).
    add: (name) => {
      const lower = name.toLowerCase();
      const have = [...groupList(built, prefs), ...built].find((x) => x[1].toLowerCase() === lower);
      if (have) return have[0];
      const id = prefix + newId();
      patch((p) => ({ custom: [...(p.custom || []), { id, name }] }));
      return id;
    },
    rename: (id, name) => patch((p) => {
      const base = built.find((x) => x[0] === id);
      if (!base) return { custom: (p.custom || []).map((c) => (c.id === id ? { ...c, name } : c)) };
      const names = { ...(p.names || {}) };
      if (name === base[1]) delete names[id]; else names[id] = name;
      return { names };
    }),
    hide: (id) => patch((p) => ({ hidden: [...new Set([...(p.hidden || []), id])] })),
    restore: (id) => patch((p) => ({ hidden: (p.hidden || []).filter((x) => x !== id) })),
    remove: (id) => { patch((p) => ({ custom: (p.custom || []).filter((c) => c.id !== id) })); forget(id); },
  };
}

// A feel or season put on a film, or taken off: the change to that film's own settings. Turning a feel on or off undoes an earlier
// correction first, so a film can always go back to TMDB's answer.
export const themeToggle = (film, id) => {
  const add = film.themesAdd || [], off = film.themesOff || [], less = (list) => list.filter((x) => x !== id);
  if (film.themes.includes(id)) return add.includes(id) ? { themesAdd: less(add) } : { themesOff: [...off, id] };
  return off.includes(id) ? { themesOff: less(off) } : { themesAdd: [...add, id] };
};
// Seasons: the film's whole list is written on its first edit, so the seed never comes back over a change.
export const seasonToggle = (film, id) => {
  const cur = film.seasons || [];
  return { seasons: cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id] };
};
