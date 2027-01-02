import { useEffect, useMemo, useState } from "react";
import { whenIdle } from "../services/images.js";
import { movieId } from "../services/tmdb.js";
import { shelfKeyResolver } from "./history.js";
import { logNo, logNumbers, newestFirst } from "./log-order.js";

// Your reviews, from two places:
//  - reviews-lb.json: the Letterboxd export (reviews.csv, through 2026-11-30), every review, owned or not. Read-only, bundled, never synced
//    (it's already public on letterboxd.com/j_ck), loaded only when something needs it.
//  - D.reviews (synced): drafts written here, drafts you marked posted, and reviews the Letterboxd feed brought in
//    since the export. { id, key, date, text, status: "draft" | "posted", rating?, rewatch?, spoiler?, tags?, updated? }
//    ids: "d:…" written here, "rss:…" from the feed, "lb:…" from the export.

let bundled = null;
const loadBundledReviews = () => (bundled ||= import("./bundled/reviews-lb.json").then((m) => m.default.map((r) => ({ ...r, status: "posted" }))));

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
const newest = newestFirst((r) => r.date, (r) => logNo(r.id));
export const reviewOrder = (a, b) => (a.status === b.status ? newest(a, b) : a.status === "draft" ? -1 : 1);

// The review a film page leads with: the one you pinned, else the newest posted. A pin is the review's day (`u.pinnedReview`), not its id:
// one review can go from a draft to the feed's copy to the export's, with a new id each time, and a film and day are one review (combineReviews).
const posted = (r) => r.status === "posted" && !!r.text;
export const leadReview = (list, pinned) => list.find((r) => posted(r) && r.date === pinned) || list.find(posted);
// Worth offering once there's something to choose between (or a pin to take off).
export const canPin = (film, list, r) => !film.notOwned && posted(r) && (film.pinnedReview === r.date || list.filter(posted).length > 1);

// Letterboxd text carries a little HTML (<i>, <b>, <blockquote>, links, <br>, <p>) and entities.
const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'", apos: "'", nbsp: " " };
export const unent = (t) => t.replace(/&(#\d+|#x[0-9a-f]+|\w+);/gi, (m, e) => ENT[e.toLowerCase()]
  ?? (e[0] === "#" ? String.fromCodePoint(e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : +e.slice(1)) : m));

export const lbFilmUrl = (film) => (movieId(film) ? `https://letterboxd.com/tmdb/${film.tmdb}/` : `https://letterboxd.com/search/${encodeURIComponent(film.name)}/`);
export const lbReviewUrl = (r) => (r.id.startsWith("lb:") ? "https://boxd.it/" + r.id.slice(3) : r.url || null);

// Every review keyed to a shelf film. The Letterboxd export arrives once the app is idle; drafts and feed reviews are in D.reviews.
// Reviews are keyed by Letterboxd's title and year; a film added in the app can carry TMDB's spelling or a year off,
// so anything that doesn't hit a shelf key exactly is matched the way watch history is.
export function useReviews(D, films) {
  const [lbReviews, setLbReviews] = useState(null);
  useEffect(() => whenIdle(() => { loadBundledReviews().then(setLbReviews, () => {}); }, 8000), []);
  const shelfKey = useMemo(() => shelfKeyResolver(films), [films]);
  const reviews = useMemo(() => {
    const keyed = (list) => list.map((r) => { const k = shelfKey(r.key); return k === r.key ? r : { ...r, key: k }; });
    return combineReviews(keyed(lbReviews || []), keyed(D.reviews));   // keyed first: two spellings of a film are still one review
  }, [lbReviews, D.reviews, shelfKey]);
  const logNos = useMemo(() => logNumbers(D.lbSeen, reviews, shelfKey), [D.lbSeen, reviews, shelfKey]);   // what came first within a day
  const reviewsByKey = useMemo(() => {
    const m = new Map();
    reviews.forEach((r) => (m.get(r.key) || m.set(r.key, []).get(r.key)).push(r));
    m.forEach((list) => list.sort(reviewOrder));
    return m;
  }, [reviews]);
  const postedCount = useMemo(() => reviews.filter((r) => r.status === "posted").length, [reviews]);
  return { reviews, reviewsByKey, postedCount, logNos };
}
