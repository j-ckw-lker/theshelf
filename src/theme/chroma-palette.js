// Chroma keeps its shell fixed: only a small, accessible palette is derived from each film.
// The existing poster-color reader supplies [hue, colorfulness, lightness].
const rgb = (h, s, l) => {
  h = ((h % 360) + 360) % 360;
  const a = s * Math.min(l, 1 - l);
  return [0, 8, 4].map(n => {
    const k = (n + h / 30) % 12;
    return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
  });
};
const hex = (v) => "#" + v.map(x => x.toString(16).padStart(2, "0")).join("");
export const CHROMA_DEFAULT = Object.freeze({ accent: "#a8d5c9", rgb: "168, 213, 201", ambient: "#1d3333" });

export function chromaPalette(reading) {
  if (!Array.isArray(reading) || !reading.every(Number.isFinite) || reading.length !== 3 || reading[1] < 6) return CHROMA_DEFAULT;
  const [h, vivid] = reading;
  // Fixed high lightness and bounded saturation keep contrast independent of how bright the artwork is.
  const strength = Math.min(1, Math.max(0, (vivid - 6) / 34));
  const light = rgb(h, 0.47 + 0.16 * strength, 0.78);
  const dark = rgb(h, 0.30 + 0.13 * strength, 0.16);
  return { accent: hex(light), rgb: light.join(", "), ambient: hex(dark) };
}
export function chromaStyle(palette) {
  if (!palette) return undefined;
  return { "--chroma-ink": palette.accent, "--chroma-rgb": palette.rgb, "--chroma-ambient": palette.ambient };
}
