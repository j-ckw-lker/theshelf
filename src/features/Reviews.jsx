// Letterboxd reviews: on film pages (with the drafts written here) and You → Reviews.
import { unent, lbFilmUrl, lbReviewUrl, reviewOrder, leadReview } from "../data/reviews.js";
import { fmtDate, splitKey, stars, todayISO } from "../lib.js";
import { useState, useEffect, useRef, useMemo } from "react";
import { I, Icon } from "../components/Icon.jsx";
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
const ReviewMeta = ({ r, pinned = false }) => (
  <span className="review-meta tnum">
    {r.status === "draft" && <span className="badge accent-badge">Draft</span>}
    {pinned && <span className="pinned-mark"><Icon d={I.pin} size={14} />Pinned</span>}
    <span>{fmtDate(r.date)}</span>
    {r.rating != null && <span className="accent">{stars(r.rating)}</span>}
    {r.rewatch && <span>Rewatch</span>}
    {r.spoiler && <span>Spoilers</span>}
  </span>
);
// Previews drop the blank lines between paragraphs: a cut-off landing on one left a line with only "…".
const snug = (t) => t.replace(/\s*(?:(?:<br\s*\/?>|<\/?p>|\n)\s*)+/gi, "\n").trim();
const ReviewBody = ({ r }) => (r.text ? <ReviewText text={snug(r.text)} className="review-text clamp" /> : <span className="muted">Empty draft</span>);
// On a film page: the review you pinned (else your newest) as a big quote on the film's color, then the rest, drafts first.
export function FilmReviews({ film, reviews, onOpen }) {
  const [all, setAll] = useState(false);
  const lead = leadReview(reviews, film.pinnedReview), color = useFilmColor(lead ? film.posterPath : null);
  const rest = reviews.filter((r) => r !== lead), shown = all ? rest : rest.slice(0, lead ? 1 : 2);
  return (
    <section className="film-reviews">
      <div className="stat-head" style={{ marginBottom: 8 }}>
        <h2 className="film-h2">Your reviews</h2>
        <button className="link" onClick={() => onOpen(null)}>Write a review</button>
      </div>
      {reviews.length === 0 && <p className="muted" style={{ margin: 0, fontSize: 15 }}>Nothing written about {film.name} yet.</p>}
      {lead && (
        <button className="review-card quote" style={color ? { "--film-color": color } : undefined} onClick={() => onOpen(lead)}>
          <ReviewText text={snug(lead.text)} className="lead-text" />
          <ReviewMeta r={lead} pinned={lead.date === film.pinnedReview} />
        </button>
      )}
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
export function ReviewSheet({ film, review, onSave, onDelete, onPin, onClose }) {   // onPin: only for one that can be pinned
  const isPosted = review.status === "posted", pinned = film.pinnedReview === review.date;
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
      foot={isPosted ? ((onPin || link) && (
        <div className="btn-row">
          {onPin && <button className="btn btn-outline" onClick={() => { onPin(!pinned); onClose(); }}>{pinned ? "Unpin" : "Pin to film"}</button>}
          {link && <a className="btn btn-outline" style={{ flex: 1.5 }} href={link} target="_blank" rel="noopener noreferrer">Open on Letterboxd</a>}
        </div>
      )) : (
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
  const [name, year] = splitKey(key);
  return { key, name, year, diary: [], notOwned: true };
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
          <ReviewMeta r={r} />
        </button>
      </div>
    </div>
  );
}
// You → Reviews: everything posted, owned or not. Drafts wait on their film's page.
export function ReviewsPage({ reviews, byKey, onOpenReview, onOpenFilm }) {
  const [n, setN] = useState(40);
  const list = useMemo(() => reviews.filter((r) => r.status === "posted").sort(reviewOrder), [reviews]);
  const rows = useMemo(() => list.slice(0, n).map((r) => {
    const f = reviewFilm(r.key, byKey);
    return { r, f, film: f.notOwned ? null : f, title: f.name, year: f.year };
  }), [list, n, byKey]);
  const art = useWatchArt(rows);   // posters for films that aren't on the shelf
  const posterOf = ({ f, film }) => (film ? f.posterPath : art[f.name + "|" + f.year]);
  const lead = rows[0]?.r.text ? rows[0] : null;
  return (
    <div className="page reviews-page">
      <div className="page-head"><h1>Reviews</h1>{list.length > 0 && <span className="muted tnum">{list.length} posted</span>}</div>
      {list.length === 0 && <div className="empty">Nothing posted yet.</div>}
      {lead && <LeadReview key={lead.r.id} row={lead} poster={posterOf(lead)} onOpenFilm={onOpenFilm} onOpenReview={onOpenReview} />}
      <div className="review-list">
        {(lead ? rows.slice(1) : rows).map((row) => { const { r, f } = row; return (
          <div key={r.id} className="review-row">
            <ReviewThumb row={row} poster={posterOf(row)} onOpenFilm={onOpenFilm} onOpenReview={onOpenReview} />
            <button className="review-body" onClick={() => onOpenReview(r)}>
              <span className="title">{f.name} <span className="muted tnum">{f.year}</span></span>
              <ReviewMeta r={r} />
              <ReviewBody r={r} />
            </button>
          </div>
        ); })}
      </div>
      {list.length > n && <button className="btn btn-outline" onClick={() => setN(n + 60)}>Show more</button>}
    </div>
  );
}
