// Add a film: search TMDB, pick the match, add copies.
import { normTitle } from "../data/history.js";
import { useState, useEffect, useRef } from "react";
import { tmdb, shapeTmdbMovie, movieId } from "../services/tmdb.js";
import { lookupUpc, rememberUpc } from "../services/upc.js";
import { Icon, I } from "../components/Icon.jsx";
import { Poster } from "../components/Poster.jsx";
import { Sheet } from "../components/Sheet.jsx";
import { useMovieSearch, searchMovies, MovieResult, yearOf } from "../components/MovieSearch.jsx";

// The camera viewfinder. Calls onCode once with the first barcode it reads, then holds that picture with `status` over it.
function CameraScan({ status, onCode, onError }) {
  const videoRef = useRef(null);
  useEffect(() => {
    let run = null, read = false;
    const start = async () => {
      const mine = run = new AbortController();
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error("This browser can't use the camera here. Type the title instead.");
        const { scanBarcode } = await import("../services/scan.js").catch(() => { throw new Error("The scanner couldn't load. Check your signal, or type the title."); });
        const code = !mine.signal.aborted && await scanBarcode(videoRef.current, mine.signal);
        if (code && !mine.signal.aborted) { read = true; navigator.vibrate?.(30); onCode(code); }
      } catch (e) {
        if (mine.signal.aborted) return;
        onError({ NotAllowedError: "Camera access is off for The Shelf. Allow it in Settings, or type the title.", NotFoundError: "No camera found. Type the title instead.",
          NotReadableError: "Another app is using the camera. Close it and try again, or type the title." }[e.name] || e.message || "Couldn't start the camera.");
      }
    };
    // iOS cuts the camera while the app is in the background, and doesn't give it back.
    const onVisible = () => { if (read) return; run.abort(); if (!document.hidden) start(); };
    start();
    document.addEventListener("visibilitychange", onVisible);
    return () => { run.abort(); document.removeEventListener("visibilitychange", onVisible); };
  }, []);
  return (
    <div className={"scan-cam" + (status ? " read" : "")}>
      <video ref={videoRef} muted playsInline />
      <div className="scan-frame" />
      <span className="scan-hint" role="status">{status || "Fill the box with the barcode"}</span>
    </div>
  );
}

export function AddSheet({ prefill, existing, onAdd, onClose }) {
  const [q, setQ] = useState(prefill?.name || "");
  const [error, setError] = useState("");
  const [chosen, setChosen] = useState(null);
  const [manual, setManual] = useState(false);
  const [year, setYear] = useState(prefill?.year || "");
  const [edition, setEdition] = useState(prefill?.label || "");
  const [rating, setRating] = useState("");
  const [saving, setSaving] = useState(false);
  // Scanning a disc: the barcode's retail title finds the film and fills the edition, and an exact title match is picked
  // for you, so most scans are scan, check, "Add to shelf". The camera's picture stays up until there's something to show.
  const [scanning, setScanning] = useState(null); // while the camera is up: { status }
  const [scan, setScan] = useState(null);         // the disc that was read: { code, retail }
  const lookup = useRef(null);
  useEffect(() => () => lookup.current?.abort(), []);
  const startScan = () => { setError(""); setScan(null); setScanning({ status: "" }); };
  const endScan = (e = "") => { lookup.current?.abort(); setScanning(null); setError(e); };
  const onCode = async (code) => {
    const { signal } = lookup.current = new AbortController(), say = (status) => !signal.aborted && setScanning({ status });
    say("Looking it up…");
    setScan({ code, retail: "" }); // even if the lookup fails, the film you type gets remembered for this barcode
    try {
      const hit = await lookupUpc(code, { signal, onWait: (s) => say(`Scanning faster than the barcode database allows. Trying again in ${s} seconds…`) });
      if (signal.aborted) return;
      const list = await searchMovies(hit.title).catch(() => []); // the form below searches again, and says what's wrong
      if (signal.aborted) return;
      setQ(hit.title); setEdition(hit.edition); setScan({ code, retail: hit.retail });
      setChosen(list.find((r) => normTitle(r.title) === normTitle(hit.title) && (!hit.year || Math.abs(yearOf(r) - hit.year) <= 1)) || null);
      endScan();
    } catch (e) { if (!signal.aborted) endScan(e.message); }
  };

  const { results, error: searchError } = useMovieSearch(q, !manual && !chosen && !scanning);

  const dupe = (name, yr, id) => existing.some((f) => (id && movieId(f) === id) || (f.name === name && f.year === yr));
  const base = () => ({ edition: edition.trim(), rating: rating === "" ? null : parseFloat(rating), lastWatched: null });
  const add = (f) => {
    onAdd({ ...f, ...base() });
    if (scan) rememberUpc(scan.code, { title: f.name, year: f.year, edition: edition.trim() }); // a second scan of this disc works offline
    onClose();
  };

  const save = async () => {
    if (manual) {
      if (!q.trim()) return setError("Enter a title.");
      if (!/^\d{4}$/.test(year.trim())) return setError("Enter a four-digit release year.");
      if (dupe(q.trim(), year.trim())) return setError("This film is already on your shelf.");
      return add({ name: q.trim(), year: year.trim() });
    }
    const yr = yearOf(chosen);
    setSaving(true);
    let details = { tmdb: chosen.id, poster: chosen.poster_path || undefined, backdrop: chosen.backdrop_path || undefined };
    try {
      const d = await tmdb(`/movie/${chosen.id}`, { append_to_response: "credits,images,keywords", include_image_language: "en,null" });
      details = shapeTmdbMovie(d);
    } catch {}
    add({ name: chosen.title, year: yr, ...details });
  };

  const owned = !!chosen && dupe(chosen.title, yearOf(chosen), chosen.id);
  const form = (
    <>
      <div>
        <label className="field-label" htmlFor="edition">Edition</label>
        <input id="edition" className="field" value={edition} onChange={(e) => setEdition(e.target.value)} placeholder="e.g. Criterion 4K, steelbook" />
      </div>
      <div>
        <label className="field-label" htmlFor="rating">Your rating</label>
        <select id="rating" className="field" value={rating} onChange={(e) => setRating(e.target.value)}>
          <option value="">Not rated</option>
          {[5, 4.5, 4, 3.5, 3, 2.5, 2, 1.5, 1, 0.5].map((r) => <option key={r} value={r}>{r} stars</option>)}
        </select>
      </div>
    </>
  );

  return (
    <Sheet title="Add a film" onClose={onClose} tall
      left={<button className="left" onClick={onClose}>Cancel</button>} right={<span />}
      foot={!scanning && (chosen || manual) && <button className="btn btn-primary" onClick={save} disabled={saving || owned}>{saving ? "Adding…" : owned ? "Already on your shelf" : "Add to shelf"}</button>}>
      {scanning ? (
        <>
          <CameraScan status={scanning.status} onCode={onCode} onError={endScan} />
          <button className="link" style={{ alignSelf: "flex-start" }} onClick={() => { endScan(); setScan(null); }}>Type a title instead</button>
        </>
      ) : chosen ? (
        <>
          {scan?.retail && <div className="muted" style={{ fontSize: 13 }}>Scanned: {scan.retail}</div>}
          <div className="result">
            <Poster path={chosen.poster_path} title={chosen.title} size="w92" />
            <div style={{ flex: 1 }}><div className="t">{chosen.title}</div><div className="s">{yearOf(chosen)}</div></div>
            <button className="link" onClick={() => setChosen(null)}>Change</button>
          </div>
          {form}
        </>
      ) : (
        <>
          <div>
            <label className="field-label" htmlFor="title">{manual ? "Title" : "Search TMDB"}</label>
            <div style={{ display: "flex", gap: 8 }}>
              <input id="title" className="field" style={{ flex: 1 }} value={q} onChange={(e) => { setQ(e.target.value); setError(""); }} placeholder="The Conversation" autoFocus={!scan && !error} />
              {!manual && <button className="btn btn-outline add-scan" onClick={startScan} aria-label="Scan a barcode"><Icon d={I.scan} size={20} sw={2} />Scan</button>}
            </div>
            {scan?.retail && <div className="muted" style={{ fontSize: 13, marginTop: 6 }}>Scanned: {scan.retail}{edition ? " · edition set to " + edition : ""}</div>}
          </div>
          {manual ? (
            <>
              <div>
                <label className="field-label" htmlFor="year">Year</label>
                <input id="year" className="field" value={year} onChange={(e) => setYear(e.target.value)} placeholder="1974" inputMode="numeric" />
              </div>
              {form}
            </>
          ) : (
            <div>
              {results && results.length === 0 && <div className="empty" style={{ padding: "12px 0" }}>No matches on TMDB.</div>}
              {(results || []).map((r) => (
                <MovieResult key={r.id} r={r} note={dupe(r.title, yearOf(r), r.id) && "already on your shelf"} onClick={() => { setChosen(r); setError(""); }} />
              ))}
            </div>
          )}
          <button className="link" style={{ alignSelf: "flex-start" }} onClick={() => { setManual(!manual); setError(""); }}>
            {manual ? "Search TMDB instead" : "Can't find it? Add it by hand"}
          </button>
        </>
      )}
      {(error || searchError) && <div style={{ color: "var(--danger)", fontSize: 14 }}>{error || searchError}</div>}
    </Sheet>
  );
}

// Tapping a greyed-out film (a director's filmography, a series in Stats): it isn't on your shelf yet.
export function PeekSheet({ f, onOwn, onClose }) {
  return (
    <Sheet title={f.name} onClose={onClose}>
      <div className="peek-hero">
        <Poster path={f.posterPath} title={f.name} size="w185" className="peek-poster" />
        <div>
          <h2>{f.name}</h2>
          <span className="muted tnum">{f.year} · Not on your shelf</span>
        </div>
      </div>
      <div className="btn-row peek-actions">
        <button className="btn btn-outline" onClick={onOwn}>I own it, add to shelf</button>
      </div>
    </Sheet>
  );
}
