// TMDB through our proxy (/api/tmdb), image URLs, and the film shape added films are saved in.
export const img = (path, size = "w342") => (path ? `https://image.tmdb.org/t/p/${size}${path}` : null);

// TMDB numbers films and shows separately, so a miniseries on the shelf (tmdbType "tv") must never be looked up as a film: null for those.
export const movieId = (film) => (film.tmdbType === "tv" ? null : film.tmdb || null);

export async function tmdb(path, params = {}) {
  const r = await fetch("/api/tmdb?" + new URLSearchParams({ path, ...params })).catch(() => { throw new Error("Check your connection."); });
  const body = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(body.error || body.status_message || "TMDB isn't answering right now.");
  return body;
}

// Who wrote it: everyone with a screenplay or writer credit (TMDB splits one script's writers between the two), else whoever did the
// nearest thing. Never the novelist or the creator of the characters.
const WRITING_JOBS = [["Screenplay", "Writer", "Co-Writer"], ["Teleplay", "Script", "Scenario Writer", "Series Composition"], ["Story", "Original Story", "Screenstory"]];
export const writersOf = (crew) => WRITING_JOBS.map((jobs) => [...new Set(crew.filter((c) => jobs.includes(c.job)).map((c) => c.name))]).find((names) => names.length) || [];

// Same shape the enrichment script bakes into collection.json, for films added in the app.
export function shapeTmdbMovie(d) {
  const crew = d.credits?.crew || [];
  const jobs = (...js) => [...new Set(crew.filter((c) => js.includes(c.job)).map((c) => c.name))];
  const best = (list, lang) => (list || [])
    .filter((x) => lang === undefined || x.iso_639_1 === lang)
    .sort((a, b) => b.vote_average - a.vote_average || b.vote_count - a.vote_count)[0];
  const backdrop = best(d.images?.backdrops, null) || best(d.images?.backdrops, "en");
  const logo = best(d.images?.logos, "en") || best(d.images?.logos);
  const out = {
    tmdb: d.id,
    runtime: d.runtime || undefined,
    genres: (d.genres || []).map((g) => g.name),
    directors: jobs("Director").slice(0, 3),
    writers: writersOf(crew),
    dop: jobs("Director of Photography").slice(0, 1),
    music: jobs("Original Music Composer", "Music").slice(0, 2),
    cast: (d.credits?.cast || []).slice(0, 3).map((c) => c.name),
    keywords: (d.keywords?.keywords || []).slice(0, 10).map((k) => k.name),
    countries: (d.production_countries || []).map((c) => c.iso_3166_1),
    lang: d.original_language || undefined,
    collection: d.belongs_to_collection?.id || undefined,
    poster: d.poster_path || undefined,
    backdrop: backdrop?.file_path || d.backdrop_path || undefined,
    logo: logo?.file_path || undefined,
  };
  for (const k of Object.keys(out)) {
    if (out[k] === undefined || (Array.isArray(out[k]) && !out[k].length)) delete out[k];
  }
  return out;
}
// Everything the shelf keeps about one film.
export const fetchFilm = async (id) => shapeTmdbMovie(await tmdb(`/movie/${id}`, { append_to_response: "credits,images,keywords", include_image_language: "en,null" }));
// The film a title and year most likely mean: one released that year if TMDB finds it, else its first guess. Undefined when it finds nothing.
export async function findMovie(title, year) {
  const found = (await tmdb("/search/movie", { query: title, ...(year ? { year } : {}) })).results || [];
  return found.find((m) => (m.release_date || "").startsWith(year)) || found[0];
}
