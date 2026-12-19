// Vercel serverless function: barcode (UPC/EAN) -> retail product title, for store mode.
// Uses UPCitemdb's free trial endpoint (no key, about 100 lookups a day per server address). Answers are
// edge-cached for 30 days since a barcode's product never changes, and the app also remembers every scan it matched.
// Only answer this app's own pages: stops other sites and casual scripts spending the daily lookup quota.
// (Browsers send Sec-Fetch-Site on every request; older ones fall back to Origin/Referer.) Not a lock: a determined
// script can fake these headers. Edge-cached answers are served without reaching this check, which is fine.
const fromThisSite = (req) => {
  const site = req.headers["sec-fetch-site"];
  if (site) return site === "same-origin";
  const src = req.headers.origin || req.headers.referer || "";
  try { return !!src && new URL(src).host === req.headers.host; } catch { return false; }
};

export default async function handler(req, res) {
  if (!fromThisSite(req)) return res.status(403).json({ error: "Only The Shelf can use this." });
  const code = String(req.query.code || "").replace(/\D/g, "");
  if (code.length < 8 || code.length > 14) return res.status(400).json({ error: "That isn't a barcode." });
  try {
    const r = await fetch("https://api.upcitemdb.com/prod/trial/lookup?upc=" + code, { headers: { Accept: "application/json" } });
    if (r.status === 429) return res.status(429).json({ error: "Barcode lookups are used up for today. Type the title instead." });
    if (!r.ok) return res.status(502).json({ error: "Couldn't reach the barcode database." });
    const j = await r.json().catch(() => null);
    if (!j || !Array.isArray(j.items)) return res.status(502).json({ error: "The barcode database returned an invalid response." });
    const item = (j.items || [])[0];
    if (!item) {
      res.setHeader("Cache-Control", "public, s-maxage=86400");
      return res.status(404).json({ error: "That barcode isn't in the database. Type the title instead." });
    }
    res.setHeader("Cache-Control", "public, s-maxage=2592000, stale-while-revalidate=2592000");
    return res.status(200).json({ code, title: item.title || "", brand: item.brand || "", image: (item.images || [])[0] || "" });
  } catch (e) {
    return res.status(502).json({ error: e.message || "Couldn't reach the barcode database." });
  }
}
