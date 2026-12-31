// The list of looks and which come in light and dark. Plain data with no imports, so vite.config.js can read it too:
// index.html's boot script gets it at build time and paints the right look before the app starts.
// Looks: whole visual identities (color, type, shape, a little copy), applied as html[data-look]: Now Playing in themes.css,
// the handoff looks generated into looks.css. Retired looks live in archive/looks/ and, for share cards only, theme/card-looks.js.
export const LOOKS = {
  colorfield:  { name: "Colorfield", brand: ["The", "Shelf"], another: "Pick another", bar: "#174a3e", darkBar: "#000000", filmColor: "band", flowColor: "blur", wide: true },
  softfocus:   { name: "Soft Focus", brand: ["The", "Shelf"], another: "Pick another", bar: "#14141f", filmColor: "blur", wide: true },
  nowplaying:  { name: "Now Playing", brand: ["The", "Shelf"], another: "Shuffle", bar: "#121212", filmColor: "flat", wide: true },
  glasshouse:  { name: "Glasshouse", brand: ["The", "Shelf"], another: "Pick another", bar: "#0e0f12", filmColor: "blur", filmFoot: true, wide: true },
  royale:      { name: "Royale", brand: ["The", "Shelf"], another: "Pick another", bar: "#000000", filmColor: "blur", filmFoot: true, youWash: true },
  nightcap:    { name: "Nightcap", brand: ["The", "Shelf"], another: "Pick another", bar: "#170a10", flowColor: "blur" },
  drivein:     { name: "Drive-In", brand: ["The", "Shelf"], another: "Pick another", bar: "#0e0d19", flowColor: "blur" },
  videoclub:   { name: "Video Club", brand: ["the", "shelf"], another: "Pick another", bar: "#22382b", darkBar: "#000000", tileTitles: true, flowColor: "blur" },
  outpost:     { name: "Outpost", brand: ["The", "Shelf"], another: "Pick another", bar: "#050b16", sharp: true },
  reference:   { name: "Reference", brand: ["The", "Shelf"], another: "Pick another", bar: "#0b0c0d", sharp: true, flowColor: "flat" },
};
// filmColor: where a look wears the film's own color (features/FilmColor.jsx): the band under Home's banner, or the film page, either flat
// or as a blur of the poster.
// flowColor: the same for the Library's Cover Flow alone, where it differs. Outpost has neither: its aurora is its light.
// youWash: You is lit by its banner, the way Home is.
// filmFoot: that light goes out partway down the film page and comes back at its foot.
// tileTitles: Home's shelves name each film where the others give its year.
// wide: also offered on a laptop. The others are phone only, and a laptop shows the default instead.
// sharp: square corners; the Theme page lists these looks after the round ones.
// Looks that come in light and dark (one shared Appearance setting). Their dark tokens live under html[data-tone="dark"].
export const TONED = new Set(["videoclub", "colorfield"]);
// What a fresh install wears, and where a saved look that no longer exists lands.
export const DEFAULT_LOOK = "colorfield";
