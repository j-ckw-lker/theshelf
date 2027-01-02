// Asks TMDB about every bundled film through the live site's proxy, so it needs no key. Used by gen-overviews.mjs and gen-writers.mjs.
import { readFileSync, writeFileSync } from "node:fs";
const file = (name) => new URL("../src/data/bundled/" + name, import.meta.url);
export const films = JSON.parse(readFileSync(file("collection.json")));
export const save = (name, data) => writeFileSync(file(name), JSON.stringify(data));
export const idOf = (f) => (f.tmdbType === "tv" ? "tv/" : "") + f.tmdb;   // TMDB numbers films and shows separately
export const ids = [...new Set(films.filter((f) => f.tmdb).map(idOf))];
// { id: what `read` makes of TMDB's answer }. Stops the script if any film goes unanswered, so nothing half-done is written.
export async function askAll(params, read) {
  const out = {}, failed = [], todo = ids.slice();
  await Promise.all(Array.from({ length: 8 }, async () => {
    for (let id; (id = todo.shift()); ) {
      const path = id.startsWith("tv/") ? "/" + id : "/movie/" + id;
      const r = await fetch("https://theshelf-psi.vercel.app/api/tmdb?" + new URLSearchParams({ path, ...params })).catch(() => null);
      if (r?.ok) out[id] = read(await r.json()); else failed.push(id);
    }
  }));
  if (failed.length) { console.error("Nothing written. TMDB didn't answer for:", failed.join(", ")); process.exit(1); }
  return out;
}
