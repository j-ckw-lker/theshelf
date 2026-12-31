// Editing several films at once (the laptop's list). Each edit is worked out film by film as a patch of that film's own settings, so it
// can be taken back exactly. Format and Label only fill in what's blank: they never write over a copy you've described.
import { newId } from "../lib.js";
import { copiesUpdate } from "./film.js";
import { themeToggle, seasonToggle } from "./groups.js";

const fillCopies = (film, field, value) => {
  if (!film.copies.length) return { copies: [{ id: newId(), format: "", package: [], label: "", note: "", [field]: value }] };
  if (film.copies.every((c) => c[field])) return null;
  return copiesUpdate(film, film.copies.map((c) => (c[field] ? c : { ...c, [field]: value })));
};
const tagToggle = (f, t) => ({ tags: f.rawTags.includes(t) ? f.rawTags.filter((x) => x !== t) : [...f.rawTags, t] });
const LISTS = { tag: [(f) => f.rawTags, tagToggle], feel: [(f) => f.themes, themeToggle], season: [(f) => f.seasons || [], seasonToggle] };

// Does this film already have it? (What lights a chip when every picked film does.)
export const hasIt = (film, kind, value) => (LISTS[kind] ? LISTS[kind][0](film).includes(value)
  : kind === "digital" ? (film.digital || null) === value : film.copies.length > 0 && film.copies.every((c) => c[kind] === value));

// { patches: { film key: patch }, off }. A tag, feel or season goes on every film without it, or off them all when they all have it.
export function bulkPatches(films, kind, value) {
  const off = !!LISTS[kind] && films.every((f) => hasIt(f, kind, value)), patches = {};
  films.forEach((f) => {
    const patch = LISTS[kind] ? (off || !hasIt(f, kind, value) ? LISTS[kind][1](f, value) : null)
      : kind === "digital" ? (hasIt(f, kind, value) ? null : { digital: value }) : fillCopies(f, kind, value);
    if (patch) patches[f.key] = patch;
  });
  return { patches, off };
}

export const applyPatches = (data, patches) => ({ ...data, ...Object.fromEntries(Object.entries(patches).map(([k, p]) => [k, { ...data[k], ...p }])) });
// Back to `before`, except where you've changed the same setting again since.
export const undoPatches = (data, patches, before) => applyPatches(data, Object.fromEntries(Object.entries(patches).map(([k, p]) => [k,
  Object.fromEntries(Object.keys(p).filter((field) => JSON.stringify(data[k]?.[field]) === JSON.stringify(p[field])).map((field) => [field, before[k]?.[field]]))])));
