// Artwork-led color for the featured film. The neutral navigation and Library remain unchanged.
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
const luminance = (channels) => {
  const [r, g, b] = channels.map(v => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return .2126 * r + .7152 * g + .0722 * b;
};
// Keep warm hues as readable as cool hues when they cover a large surface.
const toned = (h, s, l, limit) => {
  let channels = rgb(h, s, l);
  while (luminance(channels) > limit && l > .02) channels = rgb(h, s, l -= .005);
  return hex(channels);
};
export const CHROMA_DEFAULT = Object.freeze({
  accent: "#a8d5c9", rgb: "168, 213, 201", field: "#214b45", ambient: "#1d3333", surface: "#203d39",
});

export function chromaPalette(reading) {
  if (!Array.isArray(reading) || !reading.every(Number.isFinite) || reading.length !== 3 || reading[1] < 6) return CHROMA_DEFAULT;
  const [h, vivid] = reading;
  const strength = Math.min(1, Math.max(0, (vivid - 6) / 34));
  // Preserve the artwork's hue in the large areas. Keep the ink light enough for dark colored surfaces.
  const light = rgb(h, 0.64 + 0.17 * strength, 0.80);
  return {
    accent: hex(light), rgb: light.join(", "),
    field: toned(h, 0.58 + 0.22 * strength, 0.32, .055),
    ambient: toned(h, 0.48 + 0.20 * strength, 0.23, .025),
    surface: toned(h, 0.47 + 0.19 * strength, 0.27, .038),
  };
}
export function chromaStyle(palette) {
  if (!palette) return undefined;
  return {
    "--chroma-ink": palette.accent, "--chroma-rgb": palette.rgb, "--chroma-field": palette.field,
    "--chroma-ambient": palette.ambient, "--chroma-surface": palette.surface,
  };
}
