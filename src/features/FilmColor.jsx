// The film's own color, worn by the looks that ask for it (`filmColor` in theme/looks.js).
import { img } from "../services/tmdb.js";
import { useFilmColor, useFilmTint, filmLight } from "../services/poster-colors.js";
import { hideBroken } from "../components/Poster.jsx";
import { usePref } from "../data/prefs.js";
import { accentOf, flowColorOf, lookOf, useLookId, FILM_TINTS } from "../theme/registry.js";

// "The film's color" as the accent (Theme > Adjust): Home and a film's page wear the color of the picture they show; props for the page's element.
// Without one (another accent, a grey picture, not read yet) the page keeps the look's own.
export function useFilmLit(path) {
  const [look] = useLookId();
  const [accents] = usePref("shelf-accents", "");
  const lit = filmLight(useFilmColor(accentOf(look, accents) === "film" ? path : null));
  return lit ? { className: "lit", style: { "--lit": lit } } : {};
}
// Under a banner: Home's year, length, director and why this film tonight; You's numbers. In a "band" look it takes the banner's color;
// grey pictures keep the look's own.
export function PickInfo({ backdrop, children }) {
  const color = useFilmColor(lookOf(useLookId()[0]).filmColor === "band" ? backdrop : null);
  return <div className={"pick-info" + (color ? " colored" : "")} style={color ? { "--film-color": color } : undefined}>{children}</div>;
}
// Home's version, in those same looks: the banner out of focus and carrying on down the page. The banner, not the poster, because that's
// the picture Home shows; the same file, so it's never a second download.
export function HomeWash({ path }) {
  const kind = lookOf(useLookId()[0]).filmColor;
  const [tint] = usePref("shelf-film-tint", FILM_TINTS.default);
  const light = useFilmTint(kind === "blur" || kind === "flat" ? path : null);
  if (!path || !(kind === "blur" || kind === "flat") || tint === "off") return null;
  return <div className={"film-wash home " + tint} style={light} aria-hidden="true"><img key={path} src={img(path, "w780")} alt="" {...hideBroken} /></div>;
}
// The film page's background, behind everything and scrolling with it. "blur" is the poster out of focus (Theme > Poster tint),
// "flat" its main color. The banner fades into it (.film-wash ~ in styles.css). In the Library's Cover Flow the blur changes with every film,
// so it's a canvas (`live`, a ref) that Flow.jsx paints.
export function FilmWash({ film, live }) {
  const look = lookOf(useLookId()[0]), kind = live ? flowColorOf(look) : look.filmColor;
  const [tint] = usePref("shelf-film-tint", FILM_TINTS.default);
  const color = useFilmColor(kind === "flat" ? film.posterPath : null), light = useFilmTint(kind === "blur" ? film.posterPath : null);
  if (!(film.posterPath || live) || !(kind === "flat" || kind === "blur") || tint === "off") return null;
  return (
    <div className={"film-wash " + (live ? "live " : "") + (kind === "flat" ? "flat " + tint + (color === undefined ? "" : color ? " colored" : " grey") : tint)}
      style={{ "--film-color": color || undefined, ...light }} aria-hidden="true">
      {kind === "blur" && (live ? <canvas ref={live} width="40" height="60" /> : <img src={img(film.posterPath, "w92")} alt="" />)}
    </div>
  );
}
// The same poster light again at the foot of the page, in a look with `filmFoot`.
export function FilmFoot({ film }) {
  const look = lookOf(useLookId()[0]);
  const [tint] = usePref("shelf-film-tint", FILM_TINTS.default);
  const path = look.filmFoot && tint !== "off" ? film.posterPath : null;
  const light = useFilmTint(path);
  if (!path) return null;
  return <div className={"film-wash film-foot " + tint} style={light} aria-hidden="true"><img src={img(path, "w92")} alt="" /></div>;
}
