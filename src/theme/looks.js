// The list of looks and which come in light and dark. Plain data with no imports, so vite.config.js can read it too:
// index.html's boot script gets it at build time and paints the right look before the app starts.
// Looks: whole visual identities (color, type, shape, a little copy), applied as html[data-look]: Now Playing in themes.css,
// the handoff looks generated into looks.css. Retired looks live in archive/looks/ and, for share cards only, theme/card-looks.js.
export const LOOKS = {
  colorfield:  { name: "Colorfield", brand: ["The", "Shelf"], another: "Pick another", bar: "#174a3e", darkBar: "#000000" },
  halation:   { name: "Halation", brand: ["The", "Shelf"], another: "Pick another", bar: "#151315" },
  softfocus:   { name: "Soft Focus", brand: ["The", "Shelf"], another: "Pick another", bar: "#14141f" },
  nowplaying:  { name: "Now Playing", brand: ["The", "Shelf"], another: "Shuffle", bar: "#121212" },
  videoclub:   { name: "Video Club", brand: ["the", "shelf"], another: "Pick another", bar: "#22382b", darkBar: "#000000" },
};
// Looks that come in light and dark (one shared Appearance setting). Their dark tokens live under html[data-tone="dark"].
export const TONED = new Set(["videoclub", "colorfield"]);
// What a fresh install wears, and where a saved look that no longer exists lands.
export const DEFAULT_LOOK = "colorfield";
