// Poster and banner images (TMDB paths through the image helpers), with a placeholder while loading or when missing.
import { useState, useEffect, useLayoutEffect, useRef, memo } from "react";
import { img } from "../services/tmdb.js";
import { logImgProblem, heroSrcSet, heroSizes } from "../services/images.js";

// ─── SHARED BITS ────────────────────────────────────────────────────────
// The class and handler for a picture that fades in as it arrives. One the phone already holds (the tile you just tapped)
// lands within a couple of frames and just appears: fading it from blank would look slower than it is.
const AT_ONCE_MS = 120;
function useArrived(path) {
  const asked = useRef(0);
  const [cls, setCls] = useState("");
  useLayoutEffect(() => { asked.current = performance.now(); setCls(""); }, [path]);
  return [cls, () => setCls(performance.now() - asked.current < AT_ONCE_MS ? " on now" : " on")];
}
// memo: a wall of these sits under the Library's search and sheets, which redraw on every keystroke and tap.
export const Poster = memo(function Poster({ path, title, size = "w342", className = "", eager = false, low }) {
  const [failed, setFailed] = useState(false);
  const [shown, onLoad] = useArrived(path);
  useEffect(() => setFailed(false), [path]);
  const src = img(path, size);
  return (
    <div className={"poster " + className}>
      {/* The smaller copy the grid already downloaded shows instantly; the sharp one fades in over it, so it has to stay put underneath. */}
      {low && src && !failed && [].concat(low).map((sz) => <img key={sz} className="poster-low" src={img(path, sz)} alt="" decoding="sync" />)}
      {src && !failed
        ? <img src={src} alt="" loading={eager ? "eager" : "lazy"} decoding={low ? "sync" : "async"} onLoad={low && onLoad} onError={() => { logImgProblem(src, "poster"); setFailed(true); }} className={low ? "poster-hi" + shown : undefined} />
        : <div className="poster-empty">{title}</div>}
    </div>
  );
});
// A person's photo, or their initials while there's none.
export function PersonPhoto({ name, photo }) {
  const [failed, setFailed] = useState(false);
  return (
    <span className="director-photo">
      {photo && !failed ? <img src={img(photo, "w185")} alt="" onError={() => setFailed(true)} /> : <span>{name.split(" ").map((w) => w[0]).slice(0, 2).join("")}</span>}
    </span>
  );
}
// A picture that won't load stays out of sight, instead of showing the browser's broken-picture icon. Works on pictures whose address changes too.
export const hideBroken = { onError: (e) => { e.currentTarget.style.visibility = "hidden"; }, onLoad: (e) => { e.currentTarget.style.visibility = ""; } };
// A banner that fades in when it arrives instead of popping.
export function Banner({ path, pos = "center", sharp = false }) {
  const [shown, onLoad] = useArrived(path);
  // The picture starts below the status bar so none of it hides behind the clock; a soft blur of the same picture fills the bar zone.
  const src = img(path, "w780");
  return (
    <>
      <div className={"banner-fill" + shown} aria-hidden="true"><img src={src} alt="" {...hideBroken} /></div>
      <img src={src} {...(sharp && { srcSet: heroSrcSet(path), sizes: heroSizes() })} alt="" className={"banner-img" + shown} onError={hideBroken.onError} onLoad={(e) => { hideBroken.onLoad(e); onLoad(); }} style={{ objectPosition: "center " + pos }} />
    </>
  );
}
