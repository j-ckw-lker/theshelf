// Your reviews, from two places:
//  - reviews-lb.json: the Letterboxd export of 2026-10-01, for films on the shelf. Read-only, bundled, never synced
//    (it's already public on letterboxd.com/j_ck), loaded only when something needs it.
//  - D.reviews (synced): drafts written here, drafts you marked posted, and reviews the Letterboxd feed brought in
//    since the export. { id, key, date, text, status: "draft" | "posted", rating?, rewatch?, spoiler?, tags?, updated? }
//    ids: "d:…" written here, "rss:…" from the feed, "lb:…" from the export.

let bundled = null;
export const loadBundledReviews = () => (bundled ||= import("./reviews-lb.json").then((m) => m.default.map((r) => ({ ...r, status: "posted" }))));

// Same film and day counts as the same review: a draft you marked posted gives way to the real one from Letterboxd,
// and the feed's copy of a review gives way to the export's (which has the boxd.it link).
const dayKey = (r) => r.key + "|" + r.date;
export function combineReviews(lb = [], mine = []) {
  const exported = new Set(lb.map(dayKey));
  const fromFeed = new Set(mine.filter((r) => r.id.startsWith("rss:")).map(dayKey));
  const keep = mine.filter((r) => {
    if (r.status === "draft") return true;
    if (r.id.startsWith("rss:")) return !exported.has(dayKey(r));
    return !exported.has(dayKey(r)) && !fromFeed.has(dayKey(r)); // marked posted here
  });
  return [...lb, ...keep];
}

// Newest first, drafts ahead of everything.
export const reviewOrder = (a, b) => (a.status === b.status ? b.date.localeCompare(a.date) : a.status === "draft" ? -1 : 1);

// Letterboxd text carries a little HTML (<i>, <b>, <blockquote>, links, <br>, <p>) and entities.
const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'", apos: "'", nbsp: " " };
export const unent = (t) => t.replace(/&(#\d+|#x[0-9a-f]+|\w+);/gi, (m, e) => ENT[e.toLowerCase()]
  ?? (e[0] === "#" ? String.fromCodePoint(e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : +e.slice(1)) : m));
export const plainReview = (t) => unent(t.replace(/<br\s*\/?>/gi, "\n").replace(/<\/p>\s*<p>/gi, "\n\n").replace(/<[^>]*>/g, "")).trim();

export const lbFilmUrl = (film) => (film.tmdb ? `https://letterboxd.com/tmdb/${film.tmdb}/` : `https://letterboxd.com/search/${encodeURIComponent(film.name)}/`);
export const lbReviewUrl = (r) => (r.id.startsWith("lb:") ? "https://boxd.it/" + r.id.slice(3) : r.url || null);
