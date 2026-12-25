// The list of looks and which come in light and dark. Plain data with no imports, so vite.config.js can read it too:
// index.html's boot script gets it at build time and paints the right look before the app starts.
// Looks: whole visual identities (color, type, shape, a little copy), applied as html[data-look]: Now Playing in themes.css,
// the handoff looks generated into looks.css. Retired looks live in archive/looks/ and, for share cards only, theme/card-looks.js.
export const LOOKS = {
  colorfield:  { name: "Colorfield", brand: ["The", "Shelf"], another: "Pick another", bar: "#174a3e", darkBar: "#000000", filmColor: "band" },
  softfocus:   { name: "Soft Focus", brand: ["The", "Shelf"], another: "Pick another", bar: "#14141f", filmColor: "blur" },
  nowplaying:  { name: "Now Playing", brand: ["The", "Shelf"], another: "Shuffle", bar: "#121212", filmColor: "flat" },
  videoclub:   { name: "Video Club", brand: ["the", "shelf"], another: "Pick another", bar: "#22382b", darkBar: "#000000", tileTitles: true },
  matinee:     { name: "Matinee", brand: ["The", "Shelf"], another: "Pick another", bar: "#b3202c", darkBar: "#170c20", tileTitles: true },
  drivein:     { name: "Drive-In", brand: ["The", "Shelf"], another: "Pick another", bar: "#17123a" },
  badlands:    { name: "Badlands", brand: ["The", "Shelf"], another: "Pick another", bar: "#3a1c22" },
  outpost:     { name: "Outpost", brand: ["The", "Shelf"], another: "Pick another", bar: "#050b16" },
  lagoon:      { name: "Lagoon", brand: ["The", "Shelf"], another: "Pick another", bar: "#0c6379" },
  glasshouse:  { name: "Glasshouse", brand: ["The", "Shelf"], another: "Pick another", bar: "#0e0f12", filmColor: "blur" },
  reference:   { name: "Reference", brand: ["The", "Shelf"], another: "Pick another", bar: "#0b0c0d" },
  nightcap:    { name: "Nightcap", brand: ["The", "Shelf"], another: "Pick another", bar: "#170a10" },
  storyboard:  { name: "Storyboard", brand: ["The", "Shelf"], another: "Pick another", bar: "#2b2d33", darkBar: "#0f3266", tileTitles: true },
};
// filmColor: where a look wears the film's own color (features/FilmColor.jsx): the band under Home's banner, or the film page, either flat
// or as a blur of the poster.
// tileTitles: Home's shelves name each film where the others give its year.
// Looks that come in light and dark (one shared Appearance setting). Their dark tokens live under html[data-tone="dark"].
export const TONED = new Set(["videoclub", "colorfield", "matinee", "storyboard"]);
// What a fresh install wears, and where a saved look that no longer exists lands.
export const DEFAULT_LOOK = "colorfield";
