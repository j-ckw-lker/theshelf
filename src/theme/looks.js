// The list of looks and which come in light and dark. Plain data with no imports, so vite.config.js can read it too:
// index.html's boot script gets it at build time and paints the right look before the app starts.
// Looks: whole visual identities (color, type, shape, a little copy), applied as html[data-look]: Now Playing in themes.css,
// the handoff looks generated into looks.css. Retired looks live in archive/looks/ and, for share cards only, theme/card-looks.js.
export const LOOKS = {
  colorfield:  { name: "Colorfield", brand: ["The", "Shelf"], another: "Pick another", bar: "#174a3e", darkBar: "#000000", filmColor: "band" },
  softfocus:   { name: "Soft Focus", brand: ["The", "Shelf"], another: "Pick another", bar: "#14141f", filmColor: "blur" },
  nowplaying:  { name: "Now Playing", brand: ["The", "Shelf"], another: "Shuffle", bar: "#121212", filmColor: "flat" },
  glasshouse:  { name: "Glasshouse", brand: ["The", "Shelf"], another: "Pick another", bar: "#0e0f12", filmColor: "blur", filmFoot: true },
  nightcap:    { name: "Nightcap", brand: ["The", "Shelf"], another: "Pick another", bar: "#170a10" },
  drivein:     { name: "Drive-In", brand: ["The", "Shelf"], another: "Pick another", bar: "#0e0d19" },
  videoclub:   { name: "Video Club", brand: ["the", "shelf"], another: "Pick another", bar: "#22382b", darkBar: "#000000", tileTitles: true },
  outpost:     { name: "Outpost", brand: ["The", "Shelf"], another: "Pick another", bar: "#050b16", sharp: true },
  reference:   { name: "Reference", brand: ["The", "Shelf"], another: "Pick another", bar: "#0b0c0d", sharp: true },
};
// filmColor: where a look wears the film's own color (features/FilmColor.jsx): the band under Home's banner, or the film page, either flat
// or as a blur of the poster.
// filmFoot: that light goes out partway down the film page and comes back at its foot.
// tileTitles: Home's shelves name each film where the others give its year.
// sharp: square corners; the Theme page lists these looks after the round ones.
// Looks that come in light and dark (one shared Appearance setting). Their dark tokens live under html[data-tone="dark"].
export const TONED = new Set(["videoclub", "colorfield"]);
// What a fresh install wears, and where a saved look that no longer exists lands.
export const DEFAULT_LOOK = "colorfield";
