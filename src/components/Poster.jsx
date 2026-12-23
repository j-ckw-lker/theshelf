// Poster and banner images (TMDB paths through the image helpers), with a placeholder while loading or when missing.
import { useState, useEffect, memo } from "react";
import { img } from "../services/tmdb.js";
import { logImgProblem, heroSrcSet, HERO_SIZES } from "../services/images.js";

// ─── SHARED BITS ────────────────────────────────────────────────────────
// memo: a wall of these sits under the Library's search and sheets, which redraw on every keystroke and tap.
export const Poster = memo(function Poster({ path, title, size = "w342", className = "", eager = false, low }) {
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => { setFailed(false); setReady(false); }, [path]);
  const src = img(path, size);
  return (
    <div className={"poster " + className}>
      {/* The smaller copy the grid already downloaded shows instantly; the sharp one fades in over it. */}
      {low && src && !failed && !ready && [].concat(low).map((sz) => <img key={sz} className="poster-low" src={img(path, sz)} alt="" decoding="sync" />)}
      {src && !failed
        ? <img src={src} alt="" loading={eager ? "eager" : "lazy"} decoding="async" onLoad={low && (() => setReady(true))} onError={() => { logImgProblem(src, "poster"); setFailed(true); }} className={low ? "poster-hi" + (ready ? " on" : "") : undefined} />
        : <div className="poster-empty">{title}</div>}
    </div>
  );
});
// A banner that fades in when it arrives instead of popping.
export function Banner({ path, pos = "center", sharp = false }) {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(false), [path]);
  // The picture starts below the status bar so none of it hides behind the clock; a soft blur of the same picture fills the bar zone.
  const src = img(path, "w780");
  return (
    <>
      <div className={"banner-fill" + (ready ? " on" : "")} aria-hidden="true"><img src={src} alt="" /></div>
      <img src={src} {...(sharp && { srcSet: heroSrcSet(path), sizes: HERO_SIZES })} alt="" className={"banner-img" + (ready ? " on" : "")} onLoad={() => setReady(true)} style={{ objectPosition: "center " + pos }} />
    </>
  );
}
