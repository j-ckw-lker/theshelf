// One way to call TMDB from a function: the key from TMDB_API_KEY, either the short v3 "API Key" or the long v4 "Read Access Token".
const key = () => (process.env.TMDB_API_KEY || process.env.TMDB || "").trim();
export const hasTmdbKey = () => !!key();
export function tmdbFetch(path, params = {}) {
  const k = key(), url = new URL("https://api.themoviedb.org/3" + path);
  for (const p in params) url.searchParams.set(p, params[p]);
  const headers = { accept: "application/json" };
  if (k.length > 40) headers.authorization = "Bearer " + k;
  else url.searchParams.set("api_key", k);
  return fetch(url, { headers });
}
