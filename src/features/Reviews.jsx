// Letterboxd reviews: on film pages, You → Reviews, and drafts written here.
import { unent, lbFilmUrl, lbReviewUrl, reviewOrder } from "../data/reviews.js";
import { fmtDate, stars, todayISO } from "../lib.js";
import { useState, useEffect, useRef, useMemo } from "react";
import { Sheet } from "../components/Sheet.jsx";
import { Switch } from "../components/controls.jsx";
import { useWatchArt, useWatchBanner } from "../services/art.js";
import { useFilmColor } from "../services/poster-colors.js";
import { img } from "../services/tmdb.js";
import { Poster } from "../components/Poster.jsx";

export const NO_REVIEWS = [];
// Letterboxd's bit of HTML (<i>, <b>, <blockquote>, links, <br>, <p>) rendered as real formatting; everything else is
// plain text. Never injects HTML.
function ReviewText({ text, className = "review-text" }) {
  const out = [];
  const stack = [{ tag: null, kids: out }];
  const re = /<\s*(\/?)\s*(i|em|b|strong|blockquote|a|br|p)\b[^>]*>/gi;
  let last = 0, m, n = 0;
  const push = (node) => stack[stack.length - 1].kids.push(node);
  const textNode = (t) => t && push(unent(t));
  while ((m = re.exec(text))) {
    textNode(text.slice(last, m.index));
    last = re.lastIndex;
    const tag = m[2].toLowerCase(), close = !!m[1];
    if (tag === "br") { push("\n"); continue; }
    if (tag === "p") { if (close) push("\n\n"); continue; }
    if (!close) { stack.push({ tag, kids: [] }); continue; }
    const i = stack.map((x) => x.tag).lastIndexOf(tag);
    if (i < 1) continue;
    while (stack.length > i) {
      const top = stack.pop();
      const T = { i: "em", em: "em", b: "strong", strong: "strong", blockquote: "blockquote", a: "span" }[top.tag];
      stack[stack.length - 1].kids.push(<T key={n++}>{top.kids}</T>);
    }
  }
  textNode(text.slice(last).replace(/<[^>]*>/g, ""));
  while (stack.length > 1) { const top = stack.pop(); stack[stack.length - 1].kids.push(...top.kids); }
  return <div className={className}>{out}</div>;
}
const ReviewMeta = ({ r, date = true }) => (
  <span className="review-meta tnum">
    {r.status === "draft" && <span className="badge accent-badge">Draft</span>}
    {date && <span>{fmtDate(r.date)}</span>}
    {r.rating != null && <span className="accent">{stars(r.rating)}</span>}
    {r.rewatch && <span>Rewatch</span>}
    {r.spoiler && <span>Spoilers</span>}
  </span>
);
// Previews drop the blank lines between paragraphs: a cut-off landing on one left a line with only "…".
const snug = (t) => t.replace(/\s*(?:(?:<br\s*\/?>|<\/?p>|\n)\s*)+/gi, "\n").trim();
const ReviewBody = ({ r }) => (r.text ? <ReviewText text={snug(r.text)} className="review-text clamp" /> : <span className="muted">Empty draft</span>);
// On a film page: your reviews of it, drafts first.
export function FilmReviews({ film, reviews, onOpen }) {
  const [all, setAll] = useState(false);
  const shown = all ? reviews : reviews.slice(0, 2);
  return (
    <section className="film-reviews">
      <div className="stat-head" style={{ marginBottom: 8 }}>
        <h2 className="film-h2">Your reviews</h2>
        <button className="link" onClick={() => onOpen(null)}>Write a review</button>
      </div>
      {reviews.length === 0 && <p className="muted" style={{ margin: 0, fontSize: 15 }}>Nothing written about {film.name} yet.</p>}
      {shown.map((r) => (
        <button key={r.id} className="review-card" onClick={() => onOpen(r)}>
          <ReviewMeta r={r} />
          <ReviewBody r={r} />
        </button>
      ))}
      {reviews.length > 2 && <button className="link" style={{ fontSize: 14 }} onClick={() => setAll(!all)}>{all ? "Fewer" : `All ${reviews.length} reviews`}</button>}
    </section>
  );
}
// Writing (or reading) one review. Drafts save as you type. Letterboxd has no way for apps to post, so Copy puts the
// text on the clipboard and opens the film there; once it's posted, mark it, and the real one replaces it when the
// feed brings it in.
export function ReviewSheet({ film, review, onSave, onDelete, onClose }) {
  const isPosted = review.status === "posted";
  const [r, setR] = useState(review);
  const [copied, setCopied] = useState(false);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (isPosted) return;
    const t = setTimeout(() => r.text.trim() && onSave(r), 500);
    return () => clearTimeout(t);
  }, [r]);
  const recent = [...new Set([todayISO(), ...film.diary.map((e) => e.date).reverse()])].slice(0, 6);
  const dates = [...new Set([...recent, review.date])].filter(Boolean);   // its own date always shows, however old
  const copy = async () => {
    try { await navigator.clipboard.writeText(r.text); setCopied(true); } catch { setCopied(false); }
    onSave(r);
    window.open(lbFilmUrl(film), "_blank", "noopener");
  };
  const close = () => { if (!isPosted && !r.text.trim()) onDelete(r.id); else if (!isPosted) onSave(r); onClose(); };
  const link = lbReviewUrl(r);
  return (
    <Sheet title={isPosted ? "Your review" : "Draft review"} tall onClose={close}
      left={<button className="left" onClick={close}>Done</button>} right={<span />}
      foot={isPosted ? (link && <a className="btn btn-outline" href={link} target="_blank" rel="noopener noreferrer">Open on Letterboxd</a>) : (
        <div className="btn-row">
          <button className="btn btn-primary" onClick={copy} disabled={!r.text.trim()}>{copied ? "Copied · open again" : "Copy & open"}</button>
          <button className="btn btn-outline" onClick={() => { onSave({ ...r, status: "posted" }); onClose(); }} disabled={!r.text.trim()}>Mark posted</button>
        </div>
      )}>
      <div className="muted" style={{ fontSize: 14, marginTop: -4 }}>{film.name} ({film.year})</div>
      {isPosted ? (
        <>
          <span className="review-meta tnum"><span>{fmtDate(r.date)}</span>{r.rating != null && <span className="accent">{stars(r.rating)}</span>}{r.rewatch && <span>Rewatch</span>}{r.tags && <span>{r.tags}</span>}</span>
          <ReviewText text={r.text} />
        </>
      ) : (
        <>
          <div className="tag-row">
            {dates.map((d) => <button key={d} className={"chip" + (r.date === d ? " on" : "")} onClick={() => setR({ ...r, date: d })}>{d === todayISO() ? "Today" : fmtDate(d)}</button>)}
          </div>
          <textarea className="notes review-input" value={r.text} autoFocus={!r.text} placeholder={`What did ${film.name} do to you?`}
            onChange={(e) => setR({ ...r, text: e.target.value })} aria-label="Review" />
          <Switch label="Contains spoilers" on={!!r.spoiler} onChange={(v) => setR({ ...r, spoiler: v })} />
          <span className="muted" style={{ fontSize: 12, lineHeight: 1.45 }}>
            Saved as you type, and synced. Letterboxd doesn't let apps post for you, so Copy puts the text on your clipboard (tags like {"<i>"} carry over) and opens the film there. Paste it in, then come back and mark it posted.
          </span>
          {review.text.trim() && <button className="danger" style={{ alignSelf: "flex-start" }} onClick={() => { onDelete(r.id); onClose(); }}>Delete draft</button>}
        </>
      )}
    </Sheet>
  );
}
// A review's film: the one on your shelf, or just its name and year for films you've reviewed but don't own.
export const reviewFilm = (key, byKey) => {
  const f = byKey.get(key);
  if (f) return f;
  const i = key.lastIndexOf("|");
  return { key, name: key.slice(0, i), year: key.slice(i + 1), diary: [], notOwned: true };
};
// A review's poster: opens the film, or the review itself when the film isn't on the shelf.
const ReviewThumb = ({ row: { r, f, film }, poster, onOpenFilm, onOpenReview }) => (
  <button className="review-thumb" onClick={() => (film ? onOpenFilm(film) : onOpenReview(r))} data-key={film ? f.key : undefined} aria-label={film ? "Open " + f.name : f.name + ", not on your shelf"}>
    <Poster path={poster} title={f.name} size="w92" className="thumb" />
  </button>
);
// The newest review, big, over its film's picture and in that picture's color.
function LeadReview({ row, poster, onOpenFilm, onOpenReview }) {
  const { r, f, film } = row;
  const picture = useWatchBanner(row, poster), color = useFilmColor(picture);
  return (
    <div className="review-lead" style={color ? { "--film-color": color } : undefined}>
      {picture && <img key={picture} className="lead-img" src={img(picture, "w780")} alt="" style={{ objectPosition: "center " + (film?.backdropPos || "center") }} />}
      <button className="lead-quote" onClick={() => onOpenReview(r)}><ReviewText text={snug(r.text)} className="lead-text" /></button>
      <div className="lead-foot">
        <ReviewThumb row={row} poster={poster} onOpenFilm={onOpenFilm} onOpenReview={onOpenReview} />
        <button className="lead-film" onClick={() => onOpenReview(r)}>
          <span className="title">{f.name} <span className="muted tnum">{f.year}</span></span>
          <ReviewMeta r={{ ...r, status: "posted" }} />
        </button>
      </div>
    </div>
  );
}
// You → Reviews: drafts waiting to be finished, and everything posted, owned or not.
export function ReviewsPage({ reviews, byKey, onOpenReview, onOpenFilm }) {
  const count = (k) => reviews.filter((r) => r.status === k).length;
  const [seg, setSeg] = useState(() => (count("draft") ? "draft" : "posted"));
  const [n, setN] = useState(40);
  const list = useMemo(() => reviews.filter((r) => r.status === seg).sort(reviewOrder), [reviews, seg]);
  const rows = useMemo(() => list.slice(0, n).map((r) => {
    const f = reviewFilm(r.key, byKey);
    return { r, f, film: f.notOwned ? null : f, title: f.name, year: f.year };
  }), [list, n, byKey]);
  const art = useWatchArt(rows);   // posters for films that aren't on the shelf
  const posterOf = ({ f, film }) => (film ? f.posterPath : art[f.name + "|" + f.year]);
  const lead = seg === "posted" && rows[0]?.r.text ? rows[0] : null;
  return (
    <div className="page reviews-page">
      <div className="page-head"><h1>Reviews</h1></div>
      <div className="seg" role="tablist" aria-label="Show">
        {[["draft", "Drafts"], ["posted", "Posted"]].map(([k, l]) => (
          <button key={k} role="tab" aria-selected={seg === k} className={seg === k ? "on" : ""} onClick={() => { setSeg(k); setN(40); }}>
            {l} <span className="tnum seg-n">{count(k)}</span>
          </button>
        ))}
      </div>
      {list.length === 0 && <div className="empty">{seg === "draft" ? "No drafts. Add a few words when you log a watch, or tap Write a review on any film." : "Nothing posted yet."}</div>}
      {lead && <LeadReview key={lead.r.id} row={lead} poster={posterOf(lead)} onOpenFilm={onOpenFilm} onOpenReview={onOpenReview} />}
      <div className="review-list">
        {(lead ? rows.slice(1) : rows).map((row) => { const { r, f } = row; return (
          <div key={r.id} className="review-row">
            <ReviewThumb row={row} poster={posterOf(row)} onOpenFilm={onOpenFilm} onOpenReview={onOpenReview} />
            <button className="review-body" onClick={() => onOpenReview(r)}>
              <span className="title">{f.name} <span className="muted tnum">{f.year}</span></span>
              <ReviewMeta r={{ ...r, status: "posted" }} />
              <ReviewBody r={r} />
            </button>
          </div>
        ); })}
      </div>
      {list.length > n && <button className="btn btn-outline" onClick={() => setN(n + 60)}>Show more</button>}
    </div>
  );
}
