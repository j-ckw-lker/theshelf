// Writes src/data/bundled/overviews.json: TMDB's synopsis for every bundled film, so a film page has it from the start.
// Run after films are added to collection.json:  node scripts/gen-overviews.mjs
import { ids, askAll, save } from "./ask-tmdb.mjs";
const text = await askAll({ language: "en-US" }, (d) => (d.overview || "").trim());
const have = ids.filter((id) => text[id]);
save("overviews.json", Object.fromEntries(have.map((id) => [id, text[id]])));
console.log(`${have.length} of ${ids.length} have one`);
