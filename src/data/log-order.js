// What came first on a day with more than one film. A diary date has no time in it, but Letterboxd numbers every entry as you log it,
// and that number is in the ids we already keep: the feed's (lbSeen, "rss:" reviews) and the export's ("lb:" + the boxd.it code,
// which is the number in base 62 with one digit added).
const DIGITS = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
// An entry's number. Without one (logged here, not on Letterboxd yet) it counts as the newest of its day.
export const logNo = (id) => {
  const feed = /^(?:rss:)?letterboxd-\w+-(\d+)$/.exec(id);
  if (feed) return +feed[1];
  return id.startsWith("lb:") ? Math.floor([...id.slice(3)].reduce((n, c) => n * 62 + DIGITS.indexOf(c), 0) / 10) : Infinity;
};
// Sorts newest first by day, then by number; 0 when neither can tell. `no` reads an item's number, `date` its day.
export const newestFirst = (date, no) => (a, b) => (date(b) || "").localeCompare(date(a) || "") || no(b) - no(a) || 0;

// { "film@date": number } for every watch whose entry is known. `keyOf` turns a film's key into the shelf's spelling of it.
export function logNumbers(lbSeen, reviews = [], keyOf = (k) => k) {
  const out = new Map();
  reviews.forEach((r) => { const n = logNo(r.id); if (n < Infinity) out.set(r.key + "@" + r.date, n); });
  Object.entries(lbSeen).forEach(([id, watch]) => {
    const n = logNo(id), at = watch.lastIndexOf("@");
    if (n < Infinity) out.set(keyOf(watch.slice(0, at)) + watch.slice(at), n);
  });
  return out;
}
// Films, last watched first.
export const byLastWatch = newestFirst((f) => f.lastWatched, (f) => f.lastLogNo);
