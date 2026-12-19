// Store mode: scan a barcode in a shop to see if a film is already on the shelf or the wishlist.
import { useEffect, useRef, useState } from "react";
import { store, readJSON, tmdb, copyLine, money, isDigital } from "../lib.js";
import { wantId } from "../wantlist.js";
import { UPC_KEY } from "../services/upc.js";
import { Poster } from "../components/Poster.jsx";
import { Sheet } from "../components/Sheet.jsx";

// The camera viewfinder. Calls onCode once with the first barcode it reads.
export function CameraScan({ onCode, onError }) {
  const videoRef = useRef(null);
  useEffect(() => {
    let stop = null, dead = false;
    (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error("This browser can't use the camera here. Type the title instead.");
        const { startScanner } = await import("../scan.js");
        const s = await startScanner(videoRef.current, (code) => { if (!dead) { navigator.vibrate?.(30); onCode(code); } });
        if (dead) s(); else stop = s;
      } catch (e) {
        onError(e?.name === "NotAllowedError" ? "Camera access is off for The Shelf. Allow it in Settings, or type the title." : e.message || "Couldn't start the camera.");
      }
    })();
    return () => { dead = true; stop?.(); };
  }, []);
  return (
    <div className="store-cam">
      <video ref={videoRef} muted playsInline />
      <div className="store-frame" />
      <span className="store-hint">Point at the barcode on the back</span>
    </div>
  );
}
export function StoreSheet({ films, wants, onClose, onOpenFilm, onOpenWant, onAddWant, onAddShelf }) {
  const videoRef = useRef(null);
  const stopRef = useRef(null);
  const [mode, setMode] = useState("scan"); // scan | looking | result | error
  const [err, setErr] = useState("");
  const [q, setQ] = useState("");
  const [hit, setHit] = useState(null);     // { retail, title, format, label, code, match, guess }
  const [added, setAdded] = useState(false);
  const known = useRef(readJSON(UPC_KEY, {}));
  const remember = (code, v) => { if (!code) return; known.current[code] = v; store.set(UPC_KEY, JSON.stringify(known.current)); };

  const stopCam = () => { stopRef.current?.(); stopRef.current = null; };
  const startCam = async () => {
    setErr("");
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error("This browser can't use the camera here. Type the title instead.");
      const { startScanner } = await import("../scan.js");
      stopRef.current = await startScanner(videoRef.current, onCode);
    } catch (e) {
      setErr(e?.name === "NotAllowedError" ? "Camera access is off for The Shelf. Allow it in Settings, or type the title." : e.message || "Couldn't start the camera.");
    }
  };
  useEffect(() => { if (mode === "scan") startCam(); return stopCam; }, [mode]);

  const resolve = async ({ title, format = "", label = "", retail = "", code = "" }) => {
    const { findOnShelf } = await import("../scan.js");
    const remembered = code && known.current[code];
    let match = null;
    if (remembered) {
      const f = films.find((x) => x.key === remembered.key);
      const w = !f && wants.find((x) => wantId(x) === remembered.key && !x.bought);
      match = f ? { kind: "owned", film: f } : w ? { kind: "want", want: w } : null;
    }
    match = match || findOnShelf(title, films, wants);
    let guess = null;
    if (!match && navigator.onLine) {
      try {
        const r = await tmdb("/search/movie", { query: title, include_adult: "false", language: "en-US" });
        const m = (r.results || [])[0];
        if (m) guess = { name: m.title, year: (m.release_date || "").slice(0, 4), tmdb: m.id, poster: m.poster_path };
        if (guess) { const again = (await import("../scan.js")).findOnShelf(guess.name, films, wants); if (again) match = again; }
      } catch { /* offline or no luck */ }
    }
    if (match && code) remember(code, { key: match.kind === "owned" ? match.film.key : wantId(match.want), title, format, label });
    setHit({ retail, title, format, label, code, match, guess }); setAdded(false); setMode("result");
  };

  const onCode = async (code) => {
    if (navigator.vibrate) navigator.vibrate(30);
    setMode("looking");
    const mem = known.current[code];
    if (mem) return resolve({ ...mem, code });
    if (!navigator.onLine) { setErr("No signal, and this barcode hasn't been scanned before. Type the title instead."); setMode("error"); return; }
    try {
      const r = await fetch("/api/upc?code=" + code);
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || "Couldn't look that barcode up.");
      const { cleanRetailTitle } = await import("../scan.js");
      const c = cleanRetailTitle(j.title);
      remember(code, { key: null, title: c.title, format: c.format, label: c.label });
      resolve({ ...c, retail: j.title, code });
    } catch (e) { setErr(e.message); setMode("error"); }
  };

  const typed = (e) => { e.preventDefault(); if (!q.trim()) return; stopCam(); setMode("looking"); resolve({ title: q.trim() }); };
  const rank = { DVD: 1, "Blu-ray": 2, "4K": 3 };
  const result = () => {
    const { match, guess, format, label, retail } = hit;
    const thisOne = [format, label].filter(Boolean).join(" · ");
    if (match?.kind === "owned") {
      const f = match.film;
      const physical = f.copies.filter((c) => !isDigital(c));
      const best = Math.max(0, ...physical.map((c) => rank[c.format] || 0));
      const sameLabel = label && physical.some((c) => c.label === label);
      // Only call it an upgrade when the copies you've recorded have a known format to compare against.
      const verdict = !format || !best ? "You own this." : (rank[format] || 0) > best ? "You own it, but this would be an upgrade." : sameLabel && physical.some((c) => c.format === format) ? "You own this exact edition." : "You own this already.";
      return (
        <div className="store-hit owned">
          <Poster path={f.posterPath} title={f.name} size="w185" />
          <div>
            <div className="store-verdict">{verdict}</div>
            <div className="store-film">{f.name} <span className="muted tnum">{f.year}</span></div>
            {physical.length > 0 && <div className="muted store-copies">Yours: {physical.map((c) => [c.format, copyLine(c)].filter(Boolean).join(" ")).join(", ")}</div>}
            {thisOne && <div className="muted store-copies">This one: {thisOne}</div>}
            <button className="btn btn-outline" onClick={() => onOpenFilm(f)}>Open film</button>
          </div>
        </div>
      );
    }
    if (match?.kind === "want") {
      const w = match.want;
      return (
        <div className="store-hit want">
          {w.poster ? <Poster path={w.poster} title={w.film} size="w185" /> : <div className="poster empty" />}
          <div>
            <div className="store-verdict">On your wishlist.</div>
            <div className="store-film">{w.film} <span className="muted tnum">{w.year}</span></div>
            {(w.label || w.price != null) && <div className="muted store-copies">You wanted: {[w.label, w.price != null && money(w.price) + (w.store ? " at " + w.store : "")].filter(Boolean).join(" · ")}</div>}
            {thisOne && <div className="muted store-copies">This one: {thisOne}</div>}
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button className="btn btn-outline" onClick={() => onOpenWant(w)}>Open in wishlist</button>
              <button className="btn btn-outline" onClick={() => onAddShelf({ name: w.film, year: w.year, label: [label, format].filter(Boolean).join(" ") || w.label, wantId: wantId(w) })}>Bought it</button>
            </div>
          </div>
        </div>
      );
    }
    const name = guess?.name || hit.title;
    return (
      <div className="store-hit none">
        {guess?.poster ? <Poster path={guess.poster} title={name} size="w185" /> : <div className="poster empty" />}
        <div>
          <div className="store-verdict">Not on your shelf.</div>
          <div className="store-film">{name} {guess?.year && <span className="muted tnum">{guess.year}</span>}</div>
          {retail && <div className="muted store-copies">Scanned: {retail}</div>}
          <button className="btn btn-outline" disabled={added} onClick={() => {
            const w = { film: name, year: guess?.year || "", label: thisOne || "", store: "Seen in a store", poster: guess?.poster || undefined, tmdb: guess?.tmdb || undefined };
            onAddWant(w); remember(hit.code, { key: wantId(w), title: hit.title, format, label }); setAdded(true);
          }}>{added ? "On your wishlist" : "Add to wishlist"}</button>
          <button className="btn btn-outline" onClick={() => onAddShelf({ name, year: guess?.year || "", label: thisOne })}>Bought it, add to shelf</button>
        </div>
      </div>
    );
  };

  return (
    <Sheet title="Store mode" onClose={() => { stopCam(); onClose(); }} tall>
      <div className="store">
        {mode === "scan" && (
          <div className="store-cam">
            <video ref={videoRef} muted playsInline />
            <div className="store-frame" />
            {!err && <span className="store-hint">Point at the barcode on the back</span>}
          </div>
        )}
        {mode === "looking" && <div className="muted store-msg">Looking it up…</div>}
        {mode === "error" && <div className="muted store-msg">{err}</div>}
        {mode === "result" && hit && result()}
        {err && mode === "scan" && <div className="muted store-msg">{err}</div>}
        <form onSubmit={typed} className="store-type">
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Or type a title" enterKeyHint="search" />
        </form>
        {mode !== "scan" && <button className="btn btn-primary store-again" onClick={() => { setErr(""); setQ(""); setMode("scan"); }}>Scan another</button>}
      </div>
    </Sheet>
  );
}
