// Add a film: search TMDB, pick the match, add copies.
import { normTitle } from "../data/history.js";
import { useState, useEffect, useRef } from "react";
import { tmdb, shapeTmdbMovie } from "../services/tmdb.js";
import { lookupUpc, rememberUpc } from "../services/upc.js";
import { Icon, I } from "../components/Icon.jsx";
import { Poster } from "../components/Poster.jsx";
import { Sheet } from "../components/Sheet.jsx";

// The camera viewfinder. Calls onCode once with the first barcode it reads.
function CameraScan({ onCode, onError }) {
  const videoRef = useRef(null);
  useEffect(() => {
    let stop = null, dead = false;
    (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error("This browser can't use the camera here. Type the title instead.");
        const { startScanner } = await import("../services/scan.js");
        const s = await startScanner(videoRef.current, (code) => { if (!dead) { navigator.vibrate?.(30); onCode(code); } });
        if (dead) s(); else stop = s;
      } catch (e) {
        onError(e?.name === "NotAllowedError" ? "Camera access is off for The Shelf. Allow it in Settings, or type the title." : e.message || "Couldn't start the camera.");
      }
    })();
    return () => { dead = true; stop?.(); };
  }, []);
  return (
    <div className="scan-cam">
      <video ref={videoRef} muted playsInline />
      <div className="scan-frame" />
      <span className="scan-hint">Point at the barcode on the back</span>
    </div>
  );
}

export function AddSheet({ prefill, existing, onAdd, onClose }) {
  const [q, setQ] = useState(prefill?.name || "");
  const [results, setResults] = useState(null);
  const [error, setError] = useState("");
  const [chosen, setChosen] = useState(null);
  const [manual, setManual] = useState(false);
  const [year, setYear] = useState(prefill?.year || "");
  const [edition, setEdition] = useState(prefill?.label || "");
  const [rating, setRating] = useState("");
  const [saving, setSaving] = useState(false);
  // Scanning a disc: the barcode's retail title fills the search, its format/label/packaging fill the edition,
  // and an exact title match is picked for you, so most scans are scan, check, "Add to shelf".
  const [scan, setScan] = useState(null); // null | "camera" | "looking" | { code, retail, title }
  const autoPick = useRef(null);
  const onCode = async (code) => {
    setScan("looking"); setError("");
    try {
      const hit = await lookupUpc(code);
      const { editionFrom } = await import("../services/scan.js");
      setManual(false); setChosen(null);
      autoPick.current = hit.title;
      setQ(hit.title); setEdition(editionFrom(hit));
      setScan({ code, retail: hit.retail || "", title: hit.title, format: hit.format || "", label: hit.label || "" });
    } catch (e) { setScan(null); setError(e.message + " You can still search by title."); }
  };

  useEffect(() => {
    if (manual || chosen || q.trim().length < 2) { setResults(null); return; }
    let dead = false;
    const t = setTimeout(() => {
      tmdb("/search/movie", { query: q.trim() })
        .then((r) => {
          if (dead) return;
          const list = (r.results || []).slice(0, 8);
          setResults(list); setError("");
          // After a scan: if TMDB's top hit is the same title, choose it (the poster and year are there to check).
          const want = autoPick.current; autoPick.current = null;
          if (want && list[0] && normTitle(list[0].title) === normTitle(want)) setChosen(list[0]);
        })
        .catch((e) => !dead && setError(e.message));
    }, 300);
    return () => { dead = true; clearTimeout(t); };
  }, [q, manual, chosen]);

  const dupe = (name, yr, id) => existing.some((f) => (id && f.tmdb === id) || (f.name === name && f.year === yr));
  const base = () => ({ edition: edition.trim(), rating: rating === "" ? null : parseFloat(rating), lastWatched: null });

  const save = async () => {
    if (manual) {
      if (!q.trim()) return setError("Enter a title.");
      if (!/^\d{4}$/.test(year.trim())) return setError("Enter a four-digit release year.");
      if (dupe(q.trim(), year.trim())) return setError("This film is already on your shelf.");
      onAdd({ name: q.trim(), year: year.trim(), ...base() });
      return onClose();
    }
    const yr = (chosen.release_date || "").slice(0, 4);
    if (dupe(chosen.title, yr, chosen.id)) return setError("This film is already on your shelf.");
    setSaving(true);
    let details = { tmdb: chosen.id, poster: chosen.poster_path || undefined, backdrop: chosen.backdrop_path || undefined };
    try {
      const d = await tmdb(`/movie/${chosen.id}`, { append_to_response: "credits,images,keywords", include_image_language: "en,null" });
      details = shapeTmdbMovie(d);
    } catch {}
    onAdd({ name: chosen.title, year: yr, ...details, ...base() });
    if (scan?.code) rememberUpc(scan.code, { title: scan.title, format: scan.format, label: scan.label }); // a second scan of this disc works offline
    onClose();
  };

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
      foot={(chosen || manual) && <button className="btn btn-primary" onClick={save} disabled={saving}>{saving ? "Adding…" : "Add to shelf"}</button>}>
      {scan === "camera" ? (
        <>
          <CameraScan onCode={onCode} onError={(m) => { setScan(null); setError(m); }} />
          <button className="link" style={{ alignSelf: "flex-start" }} onClick={() => setScan(null)}>Type a title instead</button>
        </>
      ) : scan === "looking" ? (
        <div className="muted" style={{ padding: "8px 0", fontSize: 15 }}>Looking up that barcode…</div>
      ) : chosen ? (
        <>
          {scan?.retail && <div className="muted" style={{ fontSize: 13 }}>Scanned: {scan.retail}</div>}
          <div className="result">
            <Poster path={chosen.poster_path} title={chosen.title} size="w92" />
            <div style={{ flex: 1 }}><div className="t">{chosen.title}</div><div className="s">{(chosen.release_date || "").slice(0, 4)}</div></div>
            <button className="link" onClick={() => setChosen(null)}>Change</button>
          </div>
          {form}
        </>
      ) : (
        <>
          <div>
            <label className="field-label" htmlFor="title">{manual ? "Title" : "Search TMDB"}</label>
            <div style={{ display: "flex", gap: 8 }}>
              <input id="title" className="field" style={{ flex: 1 }} value={q} onChange={(e) => setQ(e.target.value)} placeholder="The Conversation" autoFocus />
              {!manual && <button className="btn btn-outline add-scan" onClick={() => { setError(""); setScan("camera"); }} aria-label="Scan a barcode"><Icon d={I.scan} size={20} sw={2} />Scan</button>}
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
                <button key={r.id} className="result" onClick={() => { setChosen(r); setError(""); }}>
                  <Poster path={r.poster_path} title={r.title} size="w92" />
                  <div style={{ minWidth: 0 }}>
                    <div className="t">{r.title}</div>
                    <div className="s">{(r.release_date || "").slice(0, 4) || "Year unknown"}{dupe(r.title, (r.release_date || "").slice(0, 4), r.id) ? " · already on your shelf" : ""}</div>
                  </div>
                </button>
              ))}
            </div>
          )}
          <button className="link" style={{ alignSelf: "flex-start" }} onClick={() => { setManual(!manual); setError(""); }}>
            {manual ? "Search TMDB instead" : "Can't find it? Add it by hand"}
          </button>
        </>
      )}
      {error && <div style={{ color: "var(--danger)", fontSize: 14 }}>{error}</div>}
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
