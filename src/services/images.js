// Image URLs, warming and preloading for posters, banners and title logos; failed loads are logged for Preferences → About.
import { isWide } from "../hooks.js";
import { readJSON, store } from "../lib.js";
import { img } from "./tmdb.js";

// Remember the last few images that failed to load (Preferences > About), so a broken banner says what actually broke.
export const IMG_PROBLEMS_KEY = "shelf-img-problems";
export const readImgProblems = () => readJSON(IMG_PROBLEMS_KEY, []);
export const logImgProblem = (url, note = "") => {
  const entry = { t: Date.now(), url: String(url || "").replace(/^https:\/\/image\.tmdb\.org\/t\/p\//, ""), sw: !!(navigator.serviceWorker && navigator.serviceWorker.controller), online: navigator.onLine, note };
  store.set(IMG_PROBLEMS_KEY, JSON.stringify([...readImgProblems(), entry].slice(-20)));
};
// ─── IMAGE WARMING ──────────────────────────────────────────────────────
// Start downloading art before it's asked for. The service worker keeps what arrives, so later views come from the device.
const warmed = new Set();
const warmOnce = (id, load) => { if (!warmed.has(id)) { warmed.add(id); load(); } };
const fetchImg = (src, { srcset, sizes, cors } = {}) => {
  const i = new Image();
  i.decoding = "async";
  if (cors) i.crossOrigin = "anonymous";
  if (srcset) { i.srcset = srcset; i.sizes = sizes; }
  i.src = src;
};
// A film page's poster, banner and title logo, the moment a finger lands on it, before the tap even finishes.
export const preloadFilm = (f) => f && warmOnce("film:" + f.key, () => {
  if (f.posterPath) fetchImg(img(f.posterPath, "w342"));
  if (f.backdrop) fetchImg(img(f.backdrop, "w780"));
  warmLogo(f);
});
const warmLogo = (f) => f.logo && fetchImg(img(logoPng(f.logo), "w500"), { cors: imgCors.tmdb !== false });
// Home hero art, requested exactly the way the hero asks for it (same srcset, same CORS mode) so the browser reuses the download.
// On a laptop a banner fills everything beside the sidebar, which takes TMDB's full-size file.
export const heroSizes = () => (isWide() ? "calc(100vw - 248px)" : "(max-width: 560px) 100vw, 560px");
export const heroSrcSet = (path) => `${img(path, "w780")} 780w, ${img(path, "w1280")} 1280w` + (isWide() ? `, ${img(path, "original")} 1920w` : "");
export const warmHero = (f) => f && warmOnce("hero:" + f.key, () => {
  if (f.backdrop) fetchImg(img(f.backdrop, "w780"), { srcset: heroSrcSet(f.backdrop), sizes: heroSizes() });
  warmLogo(f);
});
// Run fn when the phone is idle (or soon after, where there's no idle callback). Returns a cancel function.
export const whenIdle = (fn, timeout = 4000) => {
  if (!window.requestIdleCallback) { const t = setTimeout(fn, 1500); return () => clearTimeout(t); }
  const id = window.requestIdleCallback(fn, { timeout });
  return () => window.cancelIdleCallback(id);
};
export const loadImg = (src) => new Promise((ok, fail) => {
  const im = new Image();
  im.crossOrigin = "anonymous";
  im.onload = () => ok(im); im.onerror = fail;
  im.src = src;
});
// Does TMDB let a canvas read its pictures? null until the first one answers.
export const imgCors = { tmdb: null };
// Hand a TMDB picture a canvas can read to `use`: TMDB's own if it allows that, else the same one through this site's /api/img
// (w342 at most). Throws when neither loads, or `use` can't read it.
export async function withImg(path, size, use) {
  if (imgCors.tmdb !== false) {
    try { const out = use(await loadImg(img(path, size))); imgCors.tmdb = true; return out; } catch { if (imgCors.tmdb === null) imgCors.tmdb = false; }
  }
  return use(await loadImg("/api/img?p=" + encodeURIComponent(path) + "&size=" + (size === "w500" ? "w342" : size)));
}
// TMDB serves every SVG logo as a PNG too (same path, .png). Safari can't size an SVG without its own width, which
// left 21 films (The Goonies, Ferris Bueller, Dressed to Kill...) with an invisible 0px title, so always use the PNG.
export const logoPng = (path) => (path ? path.replace(/\.svg$/i, ".png") : path);
