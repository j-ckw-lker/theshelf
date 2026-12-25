// Vercel serverless function: barcode (UPC/EAN) -> retail product title, for scanning a disc in Add a film.
// Uses UPCitemdb's free trial endpoint (no key; 100 lookups a day and 6 a minute per server address). Answers are
// edge-cached for 30 days since a barcode's product never changes, and the app also remembers every scan it matched.
import { fromThisSite } from "./_lib/origin.js";

export default async function handler(req, res) {
  if (!fromThisSite(req)) return res.status(403).json({ error: "Only The Shelf can use this." });
  const code = String(req.query.code || "").replace(/\D/g, "");
  if (code.length < 8 || code.length > 14) return res.status(400).json({ error: "That isn't a barcode." });
  try {
    const r = await fetch("https://api.upcitemdb.com/prod/trial/lookup?upc=" + code, { headers: { Accept: "application/json" } });
    if (r.status === 429) {
      // Six a minute, or the day's hundred? The app waits out the first (`wait`, in seconds) and tries again.
      const reset = Math.ceil(+r.headers.get("x-ratelimit-reset") - Date.now() / 1000), daily = (await r.json().catch(() => null))?.code === "EXCEED_LIMIT";
      if (daily) return res.status(429).json({ error: "Barcode lookups are used up for today. Type the title instead." });
      return res.status(429).json({ error: "The barcode database is busy. Try again in a minute, or type the title.", wait: reset > 0 && reset <= 60 ? reset + 1 : 30 });
    }
    if (!r.ok) return res.status(502).json({ error: "Couldn't reach the barcode database." });
    const j = await r.json().catch(() => null);
    if (!j || !Array.isArray(j.items)) return res.status(502).json({ error: "The barcode database returned an invalid response." });
    const item = j.items[0];
    if (!item?.title) {
      res.setHeader("Cache-Control", "public, s-maxage=86400");
      return res.status(404).json({ error: "That barcode isn't in the database. Type the title instead." });
    }
    res.setHeader("Cache-Control", "public, s-maxage=2592000, stale-while-revalidate=2592000");
    return res.status(200).json({ title: item.title });
  } catch (e) {
    return res.status(502).json({ error: e.message || "Couldn't reach the barcode database." });
  }
}
