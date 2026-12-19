// The list of looks and which come in light and dark. Plain data with no imports, so vite.config.js can read it too:
// index.html's boot script gets it at build time and paints the right look before the app starts.
// Looks: whole visual identities (color, type, shape, a little copy). "archive" is the original and keeps its Colors setting;
// every other look lives in themes.css under html[data-look] (fonts bundled there, fetched only when a look uses them).
export const LOOKS = {
  archive:     { name: "Archive (original)", brand: ["The", "Shelf"], another: "Pick another", bar: "#0a0a0b" },
  videostore:  { name: "Video store", brand: ["The", "Shelf"], another: "Roll again", bar: "#141210" },
  terminal:    { name: "Terminal", brand: ["THE_SHELF", "▮"], another: "Run query", bar: "#050403" },
  grindhouse:  { name: "Grindhouse", brand: ["The", "Shelf"], another: "Next feature", bar: "#15100b" },
  nowplaying:  { name: "Now Playing", brand: ["The", "Shelf"], another: "Shuffle", bar: "#121212" },
  editorial:   { name: "Editorial", brand: ["The", "Shelf"], another: "Pick another", bar: "#1a1c22", darkBar: "#15171a" },
  videoclub:   { name: "Video Club", brand: ["the", "shelf"], another: "Pick another", bar: "#22382b", darkBar: "#000000" },
  gallery:     { name: "Gallery", brand: ["The", "Shelf"], another: "Pick another", bar: "#111111", darkBar: "#121312" },
  softfocus:   { name: "Soft Focus", brand: ["The", "Shelf"], another: "Pick another", bar: "#14141f" },
  colorfield:  { name: "Colorfield", brand: ["The", "Shelf"], another: "Pick another", bar: "#174a3e", darkBar: "#000000" },
};
// Looks that come in light and dark (one shared Appearance setting). Their dark tokens live under html[data-tone="dark"].
export const TONED = new Set(["editorial", "videoclub", "gallery", "colorfield"]);
