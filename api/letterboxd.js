// Vercel serverless function: your recent Letterboxd diary, from the public RSS feed (letterboxd.com/<user>/rss/).
// The feed carries the last ~50 activity items; diary entries have a watched date, a rating (if any) and the TMDB id,
// which is all the app needs to log them. List and review-only items (no watched date) are skipped.
// A diary entry with a review also carries its text (Letterboxd's little HTML: <i>, <b>, links, line breaks).
// Edge-cached for 30 minutes, so opening the app a lot doesn't hammer Letterboxd.
const USER = /^[a-z0-9_]{2,30}$/i;
const tag = (xml, name) => {
  const m = xml.match(new RegExp("<" + name + "[^>]*>([\\s\\S]*?)</" + name + ">"));
  return m ? m[1].replace(/^<!\[CDATA\[|\]\]>$/g, "").trim() : "";
};
// The description is the poster, then either "Watched on …" (no review) or the review, behind a spoiler notice if marked.
const review = (desc) => {
  const body = desc.replace(/^\s*<p>\s*<img[^>]*>\s*<\/p>/i, "").trim();
  const spoiler = /<p>\s*<em>\s*This review may contain spoilers\.?\s*<\/em>\s*<\/p>/i.test(body);
  const text = body.replace(/<p>\s*<em>\s*This review may contain spoilers\.?\s*<\/em>\s*<\/p>/i, "")
    .replace(/<\/p>\s*<p>/gi, "\n\n").replace(/<br\s*\/?>/gi, "\n").replace(/<\/?p>/gi, "").trim();
  return !text || /^Watched on [^<\n]*\.?$/.test(text) ? null : { text, spoiler };
};
const unescape = (s) => s.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#0*39;|&apos;/g, "'");

export default async function handler(req, res) {
  const user = String(req.query.user || "j_ck");
  if (!USER.test(user)) return res.status(400).json({ error: "That isn't a Letterboxd username." });
  try {
    const r = await fetch(`https://letterboxd.com/${user}/rss/`, { headers: { "User-Agent": "TheShelf/1.0 (personal collection app)" } });
    if (!r.ok) return res.status(r.status === 404 ? 404 : 502).json({ error: r.status === 404 ? "No Letterboxd user by that name." : `Letterboxd answered ${r.status}.` });
    const xml = await r.text();
    const entries = (xml.match(/<item>[\s\S]*?<\/item>/g) || []).map((it) => {
      const date = tag(it, "letterboxd:watchedDate");
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
      const rating = parseFloat(tag(it, "letterboxd:memberRating"));
      const rv = review(tag(it, "description"));
      return {
        id: tag(it, "guid"),
        name: unescape(tag(it, "letterboxd:filmTitle")),
        year: tag(it, "letterboxd:filmYear"),
        tmdb: Number(tag(it, "tmdb:movieId")) || null,
        date,
        rating: Number.isFinite(rating) ? rating : null,
        rewatch: tag(it, "letterboxd:rewatch") === "Yes",
        ...(rv ? { review: rv.text, spoiler: rv.spoiler, url: tag(it, "link") } : {}),
      };
    }).filter((e) => e && e.name);
    res.setHeader("Cache-Control", "public, s-maxage=1800, stale-while-revalidate=3600");
    return res.status(200).json({ user, entries });
  } catch (e) {
    return res.status(502).json({ error: e.message || "Couldn't reach Letterboxd." });
  }
}
