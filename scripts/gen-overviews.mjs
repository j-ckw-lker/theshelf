// Writes src/data/bundled/overviews.json: TMDB's synopsis for every bundled film, so a film page has it from the start.
// Asks through the live site's TMDB proxy, so it needs no key. Run after films are added to collection.json:  node scripts/gen-overviews.mjs
import { readFileSync, writeFileSync } from "node:fs";
const dir = new URL("../src/data/bundled/", import.meta.url), films = JSON.parse(readFileSync(new URL("collection.json", dir)));
const ids = [...new Set(films.filter((f) => f.tmdb).map((f) => (f.tmdbType === "tv" ? "tv/" : "") + f.tmdb))], out = {}, failed = [];
const todo = ids.slice();
await Promise.all(Array.from({ length: 8 }, async () => {
  for (let id; (id = todo.shift()); ) {
    const path = id.startsWith("tv/") ? "/" + id : "/movie/" + id;
    const r = await fetch("https://theshelf-psi.vercel.app/api/tmdb?" + new URLSearchParams({ path, language: "en-US" })).catch(() => null);
    if (!r?.ok) { failed.push(id); continue; }
    const t = ((await r.json()).overview || "").trim();
    if (t) out[id] = t;
  }
}));
if (failed.length) { console.error("Nothing written. TMDB didn't answer for:", failed.join(", ")); process.exit(1); }
writeFileSync(new URL("overviews.json", dir), JSON.stringify(Object.fromEntries(ids.filter((id) => out[id]).map((id) => [id, out[id]]))));
console.log(`${Object.keys(out).length} of ${ids.length} have one`);
