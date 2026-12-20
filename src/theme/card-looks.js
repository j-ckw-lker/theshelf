// Looks retired from the app (Dec 2026) that share cards can still be drawn in: Collage, year in review, double features.
// Their CSS is in archive/looks/; these palettes were read off that CSS (lookPalette) before it left, with each look's own accent.
// Their fonts stay bundled in card-fonts.css.
import "./card-fonts.css";

export const RETIRED_LOOKS = {
  "archive": ["Archive", { "bg": "#0a0a0b", "bg2": "#141415", "ink": "#f6f4f0", "dim": "rgba(246, 244, 240, .64)", "acc": "#dcc6a2", "accBg": "#cdb38a", "rule": "rgba(255, 255, 255, .16)", "disp": "-apple-system, BlinkMacSystemFont, \"SF Pro Display\", \"Helvetica Neue\", system-ui, sans-serif", "body": "-apple-system, BlinkMacSystemFont, \"SF Pro Text\", \"Helvetica Neue\", system-ui, sans-serif" }],
  "editorial": ["Editorial", { "bg": "#F1EDE4", "bg2": "#E7E6DD", "ink": "#202421", "dim": "#5C625C", "acc": "#2947B8", "accBg": "#2947B8", "rule": "#CDD0C8", "disp": "\"Lora\", Georgia, serif", "body": "\"Manrope\", -apple-system, system-ui, sans-serif" }],
  "editorial-dark": ["Editorial dark", { "bg": "#15171A", "bg2": "#202329", "ink": "#EEEAE0", "dim": "#A9ADA6", "acc": "#93A6F7", "accBg": "#4F69E0", "rule": "#2E3238", "disp": "\"Lora\", Georgia, serif", "body": "\"Manrope\", -apple-system, system-ui, sans-serif" }],
  "gallery": ["Gallery", { "bg": "#FAFAF8", "bg2": "#F0F1EF", "ink": "#181A19", "dim": "#676C68", "acc": "#C14032", "accBg": "#181A19", "rule": "#E1E3DF", "disp": "\"Inter\", system-ui, sans-serif", "body": "\"Inter\", -apple-system, system-ui, sans-serif" }],
  "gallery-dark": ["Gallery dark", { "bg": "#121312", "bg2": "#1E201F", "ink": "#F4F4F1", "dim": "#A6AAA6", "acc": "#F27060", "accBg": "#F4F4F1", "rule": "#2B2D2C", "disp": "\"Inter\", system-ui, sans-serif", "body": "\"Inter\", -apple-system, system-ui, sans-serif" }],
  "videostore": ["Video store", { "bg": "#141210", "bg2": "#1e1c19", "ink": "#f2eadb", "dim": "#bfb4a1", "acc": "#ff9c52", "accBg": "#ff7a1a", "rule": "rgba(242, 234, 219, .16)", "disp": "\"Bungee\", \"Arial Black\", sans-serif", "body": "\"Work Sans\", system-ui, sans-serif" }],
  "terminal": ["Terminal", { "bg": "#050403", "bg2": "#120d05", "ink": "#ffb000", "dim": "#c98a00", "acc": "#ffc640", "accBg": "#ffb000", "rule": "rgba(255, 176, 0, .35)", "disp": "\"VT323\", \"IBM Plex Mono\", monospace", "body": "\"IBM Plex Mono\", ui-monospace, monospace" }],
  "halation": ["Halation", { "bg": "#151315", "bg2": "#282023", "ink": "#F5ECE3", "dim": "#BDB1AC", "acc": "#EF9A6C", "accBg": "#E88A5C", "rule": "#493436", "disp": "\"Lora\", Georgia, serif", "body": "\"Manrope\", -apple-system, system-ui, sans-serif" }],
  "grindhouse": ["Grindhouse", { "bg": "#15100b", "bg2": "#22190f", "ink": "#f3e3c3", "dim": "#c2ad88", "acc": "#f2c64d", "accBg": "#e8b127", "rule": "rgba(232, 177, 39, .4)", "disp": "\"Alfa Slab One\", \"Rockwell\", Georgia, serif", "body": "\"Oswald\", \"Arial Narrow\", system-ui, sans-serif" }],
};
