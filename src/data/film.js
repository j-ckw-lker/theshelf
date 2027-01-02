// Film derivation: bundled data + your overrides (u) -> the film object every screen reads.
import { fkey, sortKey, letterOf } from "../lib.js";
import { parseEdition, copyBadges, pkgsOf, canonicalLabel, isDigital, digitalQuality, guessId, withRealIds, newlyRedeemed } from "./copies.js";
import { filmSeasons } from "./seasons.js";
import { ALL_THEMES } from "./shelves.js";
import { entriesOf } from "./merge.js";

// The credits a film keeps names for, in the order a person's page counts them.
export const CREDITS = [["directors", "Directed"], ["writers", "Wrote"], ["dop", "Shot"], ["music", "Scored"], ["cast", "Acted in"]];
export const creditedOn = (f) => CREDITS.flatMap(([role]) => f[role]);

export const DIGITAL_QUALITIES = ["4K", "HD", "SD"];
export const bestDigital = (qs) => DIGITAL_QUALITIES.find((q) => qs.includes(q)) || (qs.length ? "HD" : null);
// What to store when a film's physical copies are saved. The digital setting is kept as it reads now (an old "+ digital" note goes
// with the edition text), and a disc code just redeemed raises it.
export function copiesUpdate(film, copies) {
  const digital = bestDigital([film.digital, ...newlyRedeemed(copies, film.copies)].filter(Boolean));
  return { copies: withRealIds(copies.filter((c) => !isDigital(c))), ...(digital ? { digital } : {}) };
}
export function deriveFilm(raw, userData, watchLog, hiddenTags = [], customFeels = [], lookedUpWriters = {}) {
  const key = fkey(raw);
  const u = userData[key] || {};
  // "Fix the match" swaps in another film's TMDB data. One made before writers were kept mustn't show the wrong film's.
  const f = u.match ? { ...raw, writers: null, ...u.match } : raw;
  const allCopies = (u.copies || parseEdition(f.edition || "").map((c, i) => ({ ...c, id: guessId(i) })))
    .map((c) => (c.label ? { ...c, label: canonicalLabel(c.label) } : c));
  // Digital isn't a copy on the shelf, it's something the film has: the best quality you own it in, from an old
  // "Digital 4K" copy or a redeemed disc code, unless you've set it on the film page (u.digital, null = none).
  const copies = allCopies.filter((c) => !isDigital(c));
  const digital = u.digital !== undefined ? u.digital
    : bestDigital([...allCopies.filter(isDigital).map(digitalQuality), ...copies.filter((c) => c.code && c.codeRedeemed).map((c) => c.code)]);
  const diary = entriesOf(watchLog[key]);
  const logged = diary.length ? diary[diary.length - 1].date : null;
  // Your Letterboxd rating: the one bundled or added with the film, until a later watch in the diary brings a newer one.
  const ratedBy = f.rating == null ? "" : [f.lastWatched, f.addedAt, ...(f.views || [])].filter(Boolean).sort().pop() || "";
  const lbRating = diary.filter((e) => e.rating != null && e.date > ratedBy).pop()?.rating ?? f.rating;
  const views = f.views ? f.views.slice() : [];
  diary.forEach((e) => { if (!views.includes(e.date)) views.push(e.date); });
  views.sort();
  const lastWatched = [logged, f.lastWatched, views[views.length - 1]].filter(Boolean).sort().pop() || null;
  const sk = sortKey(f.name);
  const out = {
    ...f,
    key,
    // Built-in tags you've removed are invisible everywhere (shelves, filters, Sell hiding), but stay
    // stored so restoring the tag brings them back. Writes always go through rawTags.
    tags: (u.tags || []).filter((t) => !hiddenTags.includes(t)),
    rawTags: u.tags || [],
    note: u.note || "",
    offShelves: !!u.offShelves,   // blocked from Home's shelves; everywhere else still has it
    pinnedReview: u.pinnedReview || null,   // the day of the review its page leads with (leadReview, reviews.js)
    customPoster: u.poster || null,
    // Title logo: your pick from the artwork sheet ("none" = always show the name as text), else TMDB's default
    logo: u.logo === "none" ? null : u.logo || f.logo || null,
    customLogo: u.logo || null,
    backdrop: u.backdrop || f.backdrop || null,
    customBackdrop: u.backdrop || null,
    backdropPos: u.backdropPos || "center",
    posterPath: u.poster || f.poster || null,
    genres: f.genres || [], directors: f.directors || [], writers: f.writers || lookedUpWriters[f.tmdb] || [], dop: f.dop || [], music: f.music || [],
    cast: f.cast || [], countries: u.countries || f.countries || [], tmdbCountries: f.countries || [], keywords: f.keywords || [],
    edition: f.edition || "",
    rating: u.rating !== undefined ? u.rating : lbRating,
    lbRating,
    ratingSet: u.rating !== undefined,
    countriesSet: u.countries !== undefined,   // yours, in place of TMDB's (tmdbCountries)
    matched: !!u.match,
    copies,
    copiesSuggested: !u.copies && copies.length > 0,
    badges: [...copyBadges(copies), ...(!copies.length && digital ? ["Digital only"] : [])],
    digital,
    digitalOnly: !copies.length && !!digital,
    hasDigital: !!digital,
    unredeemed: copies.some((c) => c.code && !c.codeRedeemed),
    // When it joined the shelf: earliest copy purchase date, else the day it was added here, else reconstructed history.
    addedOn: copies.map((c) => c.purchased).filter(Boolean).sort()[0] || f.addedAt || f.added || null,
    addedSince: f.addedSince || null,
    special: copies.some((c) => pkgsOf(c).length > 0 || c.label),
    views, lastWatched, diary,
    yearNum: parseInt(f.year) || 0,
    recency: f.userAdded ? 1e6 + (Date.parse(f.addedAt || "2026-10-11") / 864e5) : (f.added || 0),
    get addedKey() { return this.addedOn || this.addedSince || ""; },
    sortKey: sk, letter: letterOf(sk),
  };
  // Themes come from TMDB keywords, corrected by hand per film (themesAdd / themesOff).
  const plus = u.themesAdd || [], minus = u.themesOff || [];
  out.themesAdd = plus; out.themesOff = minus;
  out.themes = [...ALL_THEMES, ...customFeels.map((c) => [c.id, c.name, () => false])].filter(([id, , t]) => plus.includes(id) || (!minus.includes(id) && t(out))).map((x) => x[0]);
  out.seasons = filmSeasons(u, key);
  return out;
}
