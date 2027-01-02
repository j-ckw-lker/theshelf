// Fills in `writers` for every film in src/data/bundled/collection.json, by the same rule the app uses for films you add (writersOf).
// Run after films are added to it:  node scripts/gen-writers.mjs
import { films, idOf, askAll, save } from "./ask-tmdb.mjs";
import { writersOf } from "../src/services/tmdb.js";
const FIXED = { "tv/16118": ["Paul Monash"] };   // Salem's Lot (1979): TMDB lists its screenwriter only as a creator
const names = await askAll({ append_to_response: "credits" }, (d) => writersOf(d.credits?.crew || []));
const out = films.map(({ writers, ...f }) => {
  const found = FIXED[idOf(f)] || names[idOf(f)] || [];
  // Beside the directors, where the film's other names are.
  return Object.fromEntries(Object.entries(f).flatMap(([k, v]) => (k === "directors" && found.length ? [[k, v], ["writers", found]] : [[k, v]])));
});
save("collection.json", out);
console.log(`${out.filter((f) => f.writers).length} of ${out.length} have one`);
