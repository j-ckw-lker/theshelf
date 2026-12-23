// The film's own color, worn by the looks that ask for it (`filmColor` in theme/looks.js).
import { img } from "../services/tmdb.js";
import { useFilmColor } from "../services/poster-colors.js";
import { usePref } from "../data/prefs.js";
import { lookOf, useLookId, FILM_TINTS } from "../theme/registry.js";

// Under a banner: Home's year, length, director and why this film tonight; You's numbers. In a "band" look it takes the banner's color;
// grey pictures keep the look's own.
export function PickInfo({ backdrop, children }) {
  const color = useFilmColor(lookOf(useLookId()[0]).filmColor === "band" ? backdrop : null);
  return <div className={"pick-info" + (color ? " colored" : "")} style={color ? { "--film-color": color } : undefined}>{children}</div>;
}
// The film page's background, behind everything and scrolling with it. "blur" is the poster out of focus (Theme > Poster tint),
// "flat" its main color. The banner fades into it (.film-wash ~ in styles.css).
export function FilmWash({ film }) {
  const kind = lookOf(useLookId()[0]).filmColor;
  const [tint] = usePref("shelf-film-tint", FILM_TINTS.default);
  const color = useFilmColor(kind === "flat" ? film.posterPath : null);
  if (!film.posterPath || !(kind === "flat" || (kind === "blur" && tint !== "off"))) return null;
  return (
    <div className={"film-wash " + (kind === "flat" ? "flat" + (color === undefined ? "" : color ? " colored" : " grey") : tint)}
      style={color ? { "--film-color": color } : undefined} aria-hidden="true">
      {kind === "blur" && <img src={img(film.posterPath, "w92")} alt="" />}
    </div>
  );
}
