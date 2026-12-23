// Image URLs, warming and preloading for posters, banners and title logos; failed loads are logged for Preferences → About.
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
export const HERO_SIZES = "(max-width: 560px) 100vw, 560px";
export const heroSrcSet = (path) => `${img(path, "w780")} 780w, ${img(path, "w1280")} 1280w`;
export const warmHero = (f) => f && warmOnce("hero:" + f.key, () => {
  if (f.backdrop) fetchImg(img(f.backdrop, "w780"), { srcset: heroSrcSet(f.backdrop), sizes: HERO_SIZES });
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
export const imgCors = { tmdb: null };
// TMDB serves every SVG logo as a PNG too (same path, .png). Safari can't size an SVG without its own width, which
// left 21 films (The Goonies, Ferris Bueller, Dressed to Kill...) with an invisible 0px title, so always use the PNG.
export const logoPng = (path) => (path ? path.replace(/\.svg$/i, ".png") : path);
