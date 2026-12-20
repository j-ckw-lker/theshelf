// Read the same area-weighted hue used by Library color sorting, but only for the visible
// film and never change its sort cache or stored preferences. All color is local to the screen.
import { useEffect, useState } from "react";
import { useLookId } from "./registry.js";
import { readColor } from "../services/poster-colors.js";
import { loadImg } from "../services/images.js";
import { img } from "../services/tmdb.js";
import { CHROMA_DEFAULT, chromaPalette } from "./chroma-palette.js";

const cache = new Map(), pending = new Map();
const keyOf = (film) => JSON.stringify([film?.backdrop || "", film?.posterPath || ""]);
async function read(src) {
  // A stalled network must not hold the in-flight cache entry forever.
  let timeout;
  try {
    const image = await Promise.race([
      loadImg(src),
      new Promise((_, reject) => { timeout = setTimeout(() => reject(new Error("Artwork read timed out")), 5000); }),
    ]);
    return readColor(image);
  } catch { return null; }
  finally { clearTimeout(timeout); }
}
function resolvePalette(film, key) {
  if (cache.has(key)) return Promise.resolve(cache.get(key));
  if (pending.has(key)) return pending.get(key);
  const promise = (async () => {
    // Use a small backdrop first. If pixel access fails, try the poster (including the existing
    // same-origin thumbnail proxy); there is no new API, and rendering never waits for a read.
    const result = (film.backdrop && await read(img(film.backdrop, "w300"))) ||
      (film.posterPath && (await read(img(film.posterPath, "w92")) ||
        await read("/api/img?p=" + encodeURIComponent(film.posterPath))));
    const palette = chromaPalette(result);
    if (result) {
      if (cache.size >= 64) cache.delete(cache.keys().next().value);
      cache.set(key, palette);
    }
    return palette;
  })().finally(() => pending.delete(key));
  pending.set(key, promise);
  return promise;
}

export function useChromaPalette(film, active = true) {
  const [look] = useLookId();
  const enabled = look === "chroma";
  const key = keyOf(film);
  const [result, setResult] = useState(null);
  useEffect(() => {
    if (!enabled) { setResult(null); return; }
    if (!active) return;
    if (!film?.backdrop && !film?.posterPath) {
      setResult({ key, palette: CHROMA_DEFAULT });
      return;
    }
    let live = true;
    resolvePalette(film, key).then(palette => { if (live) setResult({ key, palette }); });
    return () => { live = false; };
    // The source paths, not the changing derived Film object, identify a read.
  }, [enabled, active, key]);
  if (!enabled) return null;
  if (!film?.backdrop && !film?.posterPath) return CHROMA_DEFAULT;
  // Keep the last resolved color while the next image loads. Otherwise a slow
  // read flashes the default between two films, even when both have color.
  return cache.get(key) || result?.palette || CHROMA_DEFAULT;
}
