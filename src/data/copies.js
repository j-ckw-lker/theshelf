// Copies: the physical discs you own of a film. Formats, packaging, labels, and reading Letterboxd edition notes.
import { newId } from "../lib.js";

export const FORMATS = ["4K", "Blu-ray", "DVD", "Other", "Digital 4K", "Digital HD", "Digital SD"];
// Digital copies carry their resolution in the format name, like discs do (4K UHD = 2160p, Blu-ray = 1080p).
export const isDigital = (c) => /^Digital/.test(c.format || "");
export const digitalQuality = (c) => c.format.replace(/^Digital\s*/, "");   // "Digital 4K" -> "4K"
export const CODE_QUALITIES = ["4K", "HD"];
// Copies read off a Letterboxd note have placeholder ids (s0, s1…, set in film.js) until you confirm or edit them; saving gives them real ones.
export const guessId = (i) => "s" + i;
export const withRealIds = (copies) => copies.map((c) => (/^s\d{1,2}$/.test(c.id) ? { ...c, id: newId() } : c));
// The digital codes redeemed in `copies` that weren't in `before`.
export const newlyRedeemed = (copies, before) => copies.filter((c) => c.code && c.codeRedeemed && !before.some((b) => b.id === c.id && b.code === c.code && b.codeRedeemed)).map((c) => c.code);
export const PACKAGES = ["Standard", "Steelbook", "Collector's", "Box set"];
// A copy's packaging is a list (a collector's steelbook is both). Older copies stored one string, with "Standard"
// meaning none; read both. "Limited" was dropped as an option (always the same discs as Collector's), so copies
// saved with it read as Collector's. Stored data is left alone; editing the copy saves the new list.
export const pkgsOf = (c) => {
  const v = (Array.isArray(c.package) ? c.package : c.package ? [c.package] : []).map((p) => p === "Limited" ? "Collector's" : p);
  return PACKAGES.filter((p) => p !== "Standard" && v.includes(p));
};
export const REGIONS = ["A", "B", "C", "Free"];
export const LABEL_PATTERNS = [
  [/criterion/, "Criterion"], [/arrow/, "Arrow Video"], [/vinegar/, "Vinegar Syndrome"], [/radiance/, "Radiance"],
  [/shout|scream factory/, "Shout! Scream Factory"], [/kino/, "Kino Lorber"], [/\ba24\b/, "A24"], [/film vault/, "The Film Vault"],
  [/88 films/, "88 Films"], [/second sight/, "Second Sight"], [/eureka|masters of cinema/, "Eureka"], [/severin/, "Severin"],
  [/umbrella/, "Umbrella"], [/indicator|powerhouse/, "Indicator"], [/imprint/, "Imprint"], [/\bnova\b/, "Nova Media"],
  [/mondo/, "Mondo"], [/zavvi/, "Zavvi"], [/blue underground/, "Blue Underground"], [/synapse/, "Synapse"],
  [/warner/, "Warner"], [/universal/, "Universal"], [/sony/, "Sony"], [/paramount/, "Paramount"], [/disney/, "Disney"],
  [/lionsgate/, "Lionsgate"], [/neon\b/, "Neon"], [/third window/, "Third Window"], [/well go/, "Well Go USA"],
];
export const KNOWN_LABELS = LABEL_PATTERNS.map((l) => l[1]);
// One name per label, however it was typed: Shout/Scream reads as "Shout! Scream Factory", Arrow as "Arrow Video".
const LABEL_ALIASES = { shout: "Shout! Scream Factory", shoutfactory: "Shout! Scream Factory", screamfactory: "Shout! Scream Factory", shoutscreamfactory: "Shout! Scream Factory", arrow: "Arrow Video", arrowvideo: "Arrow Video" };
export const canonicalLabel = (l) => {
  if (!l) return l;
  const t = l.trim();
  return LABEL_ALIASES[t.toLowerCase().replace(/[^a-z]/g, "")] || t;
};
// Turn a free-text Letterboxd note ("2 copies. 4k steelbook & blu ray steelbook") into suggested copies.
export function parseEdition(text = "") {
  let t = text.toLowerCase().replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&nbsp;/g, " ").replace(/[’`]/g, "'");
  t = t.replace(/\b\d+\s+copies\.?/g, " ").replace(/\s+/g, " ").trim();
  t = t.replace(/black\s*(&|and)\s*chrome/g, "blackxchrome");
  if (!t) return [];
  const out = [];
  t.split(/,|&|\band\b|\+|;/).map((s) => s.trim()).filter(Boolean).forEach((part) => {
    const n = +(part.match(/^(\d+)\s+(?!films)/) || [])[1] || 1;   // "2 4K steelbooks", but 88 Films is a label
    const format = /\b4k\b|uhd/.test(part) ? "4K" : /blu.?ray|\bbd\b/.test(part) ? "Blu-ray" : /dvd/.test(part) ? "DVD" : "";
    const pkg = [/steel/.test(part) && "Steelbook", /limited|collector/.test(part) && "Collector's",
      /collection|box|trilogy/.test(part) && "Box set"].filter(Boolean);
    const lab = LABEL_PATTERNS.find(([re]) => re.test(part));
    const leftover = part
      .replace(lab ? lab[1].toLowerCase() : "", "").replace(/^\d+\s+/, "").replace(/\b4k\b|uhd|blu.?rays?|\bbd\b|dvds?|steelbooks?|collector'?s?|edition|limited|ultra hd/g, "")
      .replace(lab ? lab[0] : /$^/, "").replace(/\bthe\b|\bw\/|\s+/g, " ").trim();
    const note = leftover.length > 2
      ? part.replace(/^\d+\s+/, "").replace("blackxchrome", "Black & Chrome").replace(/^\w/, (c) => c.toUpperCase()) : "";
    for (let i = 0; i < Math.min(n, 6); i++) out.push({ id: newId(), format, package: pkg, label: lab ? lab[1] : "", note });
  });
  return out;
}

export function copyBadges(copies) {
  const out = [];
  if (copies.some((c) => c.format === "4K")) out.push("4K");
  if (copies.length && copies.every(isDigital)) out.push("Digital only");
  if (copies.some((c) => pkgsOf(c).includes("Steelbook"))) out.push("Steelbook");
  [...new Set(copies.map((c) => c.label).filter(Boolean))].forEach((l) => out.push(l));
  const physical = copies.filter((c) => !isDigital(c));
  if (physical.length > 1) out.push(physical.length + " copies");
  return out;
}

export const copyLine = (c) => (isDigital(c) ? c.label || "Digital copy" : [...pkgsOf(c), c.label || null].filter(Boolean).join(" · ") || "Standard");
