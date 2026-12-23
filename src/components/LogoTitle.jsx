// Film title logos: measured once on a canvas (tone for dark pages, ink/mixed/pale for light ones), cached in localStorage,
// and drawn by LogoTitle. Measuring and drawing stay together here on purpose: the title must never wait on the measure.
import { readJSON, store } from "../lib.js";
import { img } from "../services/tmdb.js";
import { loadImg, imgCors, logoPng } from "../services/images.js";
import { usePref } from "../data/prefs.js";
import { useState, useEffect, useRef } from "react";

// Logo art when it has really loaded, the plain-type name the rest of the time (still loading, errored, or loaded blank),
// so the title slot is never empty.
// Many TMDB title logos are black, made for light posters; on the dark hero they disappear and the film looks
// untitled. Measure the logo once: a mostly-dark one is shown as a white silhouette, an unreadable one falls back to text.
// Tones are remembered across launches, so a logo seen once never has to be measured (or flicker) again.
// ---- Title logos ----
// A logo file is drawn for a dark banner. Each one is measured once, on a canvas, and remembered ("tone:page") so every
// page can pick a treatment. Styling lives in styles.css ("Title logos"); looks only decide what a page's background is.
//   tone (dark pages, and the Home banner): "dark" = mostly invisible on a dark banner, so its lightness is flipped (never a silhouette);
//        "vivid" = mostly a strong color (shown as is); "light"; "empty" = nothing there.
//   page (the film page of a light look, where the title sits on paper): "ink" = dark enough to read as drawn;
//        "mixed" = shown in its colors with a dark outline; "pale" = white/gold/yellow, shown as solid dark ink.
const LOGO_ART_KEY = "shelf-logo-art-v1";
const logoArt = new Map(Object.entries(readJSON(LOGO_ART_KEY, {})));
function rememberArt(path, art) {
  if (!art) return art;
  logoArt.set(path, art);
  try { store.set(LOGO_ART_KEY, JSON.stringify(Object.fromEntries([...logoArt].slice(-700)))); } catch {}
  return art;
}
// Returns "tone:page", or null when the image can't be read (no CORS), so we never guess.
function analyseLogo(im) {
  try {
    // 240px wide and a low alpha cut-off: thin, letter-spaced titles (Arrival) shrink to faint pixels and used to read as "empty"
    const c = document.createElement("canvas"), w = (c.width = 240), h = (c.height = Math.max(1, Math.round((im.naturalHeight / im.naturalWidth) * 240)));
    const g = c.getContext("2d"); g.drawImage(im, 0, 0, w, h);
    const d = g.getImageData(0, 0, w, h).data; let n = 0, seen = 0, vivid = 0, ink = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 40) {
      n++;
      const r = d[i], gg = d[i + 1], b = d[i + 2], mx = Math.max(r, gg, b), mn = Math.min(r, gg, b), lum = 0.2126 * r + 0.7152 * gg + 0.0722 * b;
      // visible on near-black: bright enough, or a strong color (a red title reads fine even though its luminance is low)
      const strong = mx > 150 && mx - mn > 80;
      if (strong) vivid++;
      if (lum > 95 || strong) seen++;
      if (lum < 150) ink++;   // readable on paper
    }
    if (n < 30) return "empty:pale";
    const tone = seen / n < 0.3 ? "dark" : vivid / seen > 0.5 ? "vivid" : "light";
    return tone + ":" + (ink / n >= 0.7 ? "ink" : ink / n >= 0.3 ? "mixed" : "pale");
  } catch { return null; }
}
async function measureLogo(path) {
  if (logoArt.has(path)) return logoArt.get(path);
  const tryLoad = async (src) => { try { return await loadImg(src); } catch { return null; } };
  const im = (imgCors.tmdb !== false && await tryLoad(img(path, "w185"))) || await tryLoad("/api/img?p=" + encodeURIComponent(path) + "&size=w185");
  return im ? rememberArt(path, analyseLogo(im)) : null;
}
// Preferences > Theme > Film titles: "logo" (the studio title art, default) or "text" (the name, set in the theme's type).
export function LogoTitle({ film }) {
  const [style] = usePref("shelf-title-style", "logo");
  const logo = style === "text" ? null : film.logo;
  return <LogoTitleArt key={logo || "text"} film={{ ...film, logo }} />;   // a different logo starts over: what we know of the last one doesn't apply
}
function LogoTitleArt({ film: f0 }) {
  const film = f0.logo && /\.svg$/i.test(f0.logo) ? { ...f0, logo: logoPng(f0.logo) } : f0;
  const [state, setState] = useState(film.logo ? "loading" : "failed");
  const [art, setArt] = useState(film.logo ? logoArt.get(film.logo) || null : null);
  // Ask for a readable (CORS) copy when TMDB allows it; if that fails (say an older cached copy that isn't), retry plainly.
  // Ask for the readable (CORS) copy from the first request unless we already know this logo's art or know TMDB won't allow it:
  // then one download is both the picture and its measurement. (Before, an unknown imgCors.tmdb meant a plain load, which couldn't be measured,
  // so the title waited for a second download that queued behind every poster on screen.)
  const [cors, setCors] = useState(imgCors.tmdb !== false && !(film.logo && logoArt.has(film.logo)));
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (el && el.complete) setState(el.naturalWidth > 0 ? "ok" : "failed");
    if (film.logo && !logoArt.has(film.logo)) measureLogo(film.logo).then((a) => a && setArt(a));
  }, []);
  const [tone, page] = (art || ":").split(":");
  // The name stands in until the logo has loaded AND we know how to show it, then the logo fades in once. It waits a moment itself
  // (.name-wait), so a logo that is nearly here never flashes the name first.
  // (Before, a black logo could appear, vanish into the dark hero, then pop back white.) Unreadable image: keep the name.
  const show = state === "ok" && !!art && tone !== "empty";
  return (
    <>
      {film.logo && state !== "failed" && tone !== "empty" && (
        <img ref={ref} src={img(film.logo, "w500")} alt={film.name} key={cors ? "c" : "p"} crossOrigin={cors ? "anonymous" : undefined}
          onLoad={(e) => {
            const el = e.currentTarget;
            if (!(el.naturalWidth > 0)) return setState("failed");
            // Read it off the logo we just loaded when the browser allows it: no second download, no wait.
            if (!logoArt.has(film.logo)) { const a = rememberArt(film.logo, analyseLogo(el)); if (a) setArt(a); }
            setState("ok");
          }}
          onError={() => (cors ? setCors(false) : setState("failed"))}
          className={(tone === "dark" ? "logo-dark " : tone === "vivid" ? "logo-vivid " : "") + (page ? "logo-" + page + " " : "") + (show ? "logo-in" : "")}
          style={show ? undefined : { position: "absolute", width: 1, height: 1, opacity: 0, pointerEvents: "none" }} />
      )}
      {!show && <span className={[film.name.length > 22 && "long", film.logo && state !== "failed" && tone !== "empty" && "name-wait"].filter(Boolean).join(" ") || undefined}>{film.name}</span>}
    </>
  );
}
