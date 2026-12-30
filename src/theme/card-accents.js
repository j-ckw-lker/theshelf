// Accent colors any share card can wear, whatever its look ("" = the look's own). One choice covers every look, so each color is
// darkened or lightened just enough to read on the look's background.
export const CARD_ACCENTS = [["gold", "Gold", "#EDBB4F"], ["orange", "Orange", "#FF8648"], ["red", "Red", "#EC4B4B"], ["pink", "Pink", "#F58AB8"],
  ["violet", "Violet", "#AB90FA"], ["blue", "Blue", "#5FA3FF"], ["teal", "Teal", "#45CBB8"], ["green", "Green", "#62D27C"]];

const channels = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const luminance = (rgb) => { const [r, g, b] = rgb.map((v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrast = (a, b) => { const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };
const READABLE = 4.5;   // WCAG AA: the smallest accent type on a card is a label
// A color ("#rrggbb") made readable on `bg` ("#rrggbb"). One that already reads, or isn't in that form, comes back as it is.
export function readable(hex, bg) {
  if (![hex, bg].every((c) => /^#[0-9a-f]{6}$/i.test(c))) return hex;
  // Lightness moves, hue and saturation don't: mixed with black, pink and gold turn to mud on a light page.
  const [r, g, b] = channels(hex), page = channels(bg), hi = Math.max(r, g, b), lo = Math.min(r, g, b), mid = (hi + lo) / 2, step = luminance(page) > 0.18 ? -2 : 2;
  let c = [r, g, b];
  for (let l = mid; contrast(c, page) < READABLE && l > 0 && l < 255; ) {
    l += step;
    const spread = Math.min(l, 255 - l) / Math.min(mid, 255 - mid);
    c = [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(l + (v - mid) * spread))));
  }
  return "#" + c.map((v) => v.toString(16).padStart(2, "0")).join("");
}
// An accent by id, readable on `bg`; null for "" or one that no longer exists.
export function cardAccent(id, bg) {
  const hex = CARD_ACCENTS.find((a) => a[0] === id)?.[2];
  return hex ? readable(hex, bg) : null;
}
