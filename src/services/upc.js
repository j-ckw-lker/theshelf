// Barcode lookups through /api/upc, remembered on this device.
import { readJSON, store } from "../lib.js";

// ─── STORE MODE ─────────────────────────────────────────────────────────
// Scan a disc in a shop: do you own it, which copy, is this one an upgrade, is it on the wishlist? Barcodes go through
// api/upc.js to get the retail title (online only); a barcode you've matched before is remembered, so a second scan
// works offline. Typing a title always works, signal or not.
export const UPC_KEY = "shelf-upc";
// Barcode -> { title, format, label, pkg, retail }. Remembered barcodes answer offline; new ones go to api/upc.js.
export async function lookupUpc(code) {
  const mem = readJSON(UPC_KEY, {})[code];
  if (mem?.title) return { ...mem, code };
  if (!navigator.onLine) throw new Error("No signal, and this barcode hasn't been scanned before. Type the title instead.");
  const r = await fetch("/api/upc?code=" + code);
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || "Couldn't look that barcode up.");
  const { cleanRetailTitle } = await import("../scan.js");
  return { ...cleanRetailTitle(j.title), retail: j.title, code };
}
export function rememberUpc(code, v) {
  if (!code) return;
  const all = readJSON(UPC_KEY, {});
  all[code] = { ...(all[code] || {}), ...v };
  store.set(UPC_KEY, JSON.stringify(all));
}
