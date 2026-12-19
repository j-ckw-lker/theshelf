// Backup & sync: cloud sync panel, backup files, restores, Letterboxd and CSV imports.
import { useState, useEffect, useRef } from "react";
import { readJSON, todayISO, fmtDate } from "../lib.js";
import { entriesOf } from "../merge.js";
import { backupSummary, validateBackup } from "../backup-data.js";
import { LB_SEEN } from "../services/letterboxd.js";

// RFC 4180-ish CSV: quoted fields, doubled quotes, commas and newlines inside quotes.
function parseCSV(text) {
  const rows = []; let row = [], cur = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch;
    } else if (ch === '"') q = true;
    else if (ch === ",") { row.push(cur); cur = ""; }
    else if (ch === "\n" || ch === "\r") { if (ch === "\r" && text[i + 1] === "\n") i++; row.push(cur); rows.push(row); row = []; cur = ""; }
    else cur += ch;
  }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  return rows.filter((r) => r.some((x) => x.trim()));
}
// Relative "synced" time for the status line.
const ago = (t) => {
  if (!t) return "";
  const s = Math.round((Date.now() - t) / 1000);
  return s < 45 ? "just now" : s < 3600 ? Math.round(s / 60) + " min ago" : s < 86400 ? Math.round(s / 3600) + " hr ago" : new Date(t).toLocaleDateString();
};
function SyncPanel({ sync }) {
  const [pass, setPass] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [confirmOff, setConfirmOff] = useState(false);
  const [copied, setCopied] = useState(false);
  const st = sync.status;
  // Keep "x min ago" honest while the sheet stays open.
  const [, tick] = useState(0);
  useEffect(() => { const id = setInterval(() => tick((n) => n + 1), 30000); return () => clearInterval(id); }, []);
  if (st.state === "choose") {
    return (
      <section className="stat-section sync">
        <h2>Sync</h2>
        <p className="muted sync-note">This phone and your cloud copy both have data. Which should win?</p>
        <div className="btn-row" style={{ flexDirection: "column" }}>
          <button className="btn btn-primary" onClick={() => sync.choose("merge")}>Combine both (recommended)</button>
          <button className="btn btn-outline" onClick={() => sync.choose("cloud")}>Use the cloud copy</button>
          <button className="btn btn-outline" onClick={() => sync.choose("phone")}>Replace the cloud copy with this phone</button>
        </div>
      </section>
    );
  }
  if (!sync.on) {
    return (
      <section className="stat-section sync">
        <h2>Sync</h2>
        <p className="muted sync-note">Keeps a copy of your tags, copies, watches, posters and double features in the cloud, so deleting the app or switching phones doesn't lose them. Pick a passphrase and use the same one on any device.</p>
        <form onSubmit={(e) => { e.preventDefault(); if (pass.trim().length >= 8) sync.connect(pass.trim()); }} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <input id="sync-pass" className="field" type="password" autoComplete="current-password" value={pass} onChange={(e) => setPass(e.target.value)} placeholder="Passphrase (8+ characters)" aria-label="Sync passphrase" />
          <button className="btn btn-primary" type="submit" disabled={pass.trim().length < 8 || st.state === "syncing"}>{st.state === "syncing" ? "Connecting…" : "Turn on sync"}</button>
        </form>
        {st.error && <p className="sync-error">{st.error}</p>}
        <p className="muted sync-note">Keep it somewhere safe, like your password manager. Without it the cloud copy can't be opened.</p>
      </section>
    );
  }
  // "Synced" is when this phone last confirmed it matches the cloud (a Sync now, opening the app, a save).
  // When the cloud copy itself last changed is a separate, smaller line.
  const label = st.state === "syncing" ? "Syncing…" : st.state === "error" ? "Not synced" : st.restored ? "Restored from the cloud " + ago(st.checked || st.at) : st.checked || st.at ? "Synced " + ago(st.checked || st.at) : "On";
  return (
    <section className="stat-section sync">
      <div className="stat-head">
        <h2>Sync</h2>
        <span className={"sync-dot " + (st.state === "error" ? "bad" : st.state === "syncing" ? "busy" : "ok")}>{label}</span>
      </div>
      {st.state === "error" && <p className="sync-error">{st.error}</p>}
      <p className="muted sync-note">Changes save to the cloud a moment after you make them, and the app checks for newer copies whenever you open it.{st.at && st.checked && st.state === "ok" ? ` Last change saved ${ago(st.at)}.` : ""}</p>
      {/* The passphrase lives only on this device and in your head: let it be read back, and warn before Turn off forgets it. */}
      {(showPass || confirmOff) && (
        <div className="sync-pass">
          <code>{sync.pass}</code>
          <button className="link" onClick={() => navigator.clipboard?.writeText(sync.pass).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1800); }, () => {})}>{copied ? "Copied" : "Copy"}</button>
        </div>
      )}
      {confirmOff ? (
        <>
          <p className="sync-error">This erases the passphrase from this device. Your cloud copy stays, but you'll need the passphrase above to turn sync back on here or on any new device. Save it somewhere first.</p>
          <div style={{ display: "flex", gap: 22 }}>
            <button className="link" style={{ color: "var(--danger)" }} onClick={() => { setConfirmOff(false); setShowPass(false); sync.disconnect(); }}>Turn off</button>
            <button className="link" onClick={() => setConfirmOff(false)}>Cancel</button>
          </div>
        </>
      ) : (
        <div style={{ display: "flex", flexWrap: "wrap", columnGap: 22, rowGap: 8 }}>
          <button className="link" onClick={sync.syncNow}>Sync now</button>
          <button className="link" onClick={() => setShowPass((v) => !v)}>{showPass ? "Hide passphrase" : "Show passphrase"}</button>
          <button className="link" style={{ color: "var(--label-2)" }} onClick={() => setConfirmOff(true)}>Turn off on this device</button>
        </div>
      )}
    </section>
  );
}
export function Backup({ D, sync, films, bare }) {
  const fileRef = useRef(null);
  const lbRef = useRef(null);
  const [msg, setMsg] = useState("");
  const [lbMsg, setLbMsg] = useState("");
  const [pendingRestore, setPendingRestore] = useState(null);
  const doDiary = (e) => {
    const file = e.target.files[0]; if (!file) return;
    e.target.value = "";
    const r = new FileReader();
    r.onload = () => {
      const rows = parseCSV(String(r.result || ""));
      const head = (rows.shift() || []).map((h) => h.trim().toLowerCase());
      const col = (n) => head.indexOf(n);
      const iName = col("name"), iYear = col("year"), iRating = col("rating"), iWatched = col("watched date"), iDate = col("date"), iRe = col("rewatch");
      if (iName < 0 || iWatched < 0) { setLbMsg("That isn't diary.csv. It's the file with a Watched Date column, inside the Letterboxd export."); return; }
      const owned = new Map(films.map((f) => [(f.name + "|" + f.year).toLowerCase(), f.key]));
      const byKey = {};
      let n = 0, mine = 0;
      rows.forEach((row) => {
        const name = (row[iName] || "").trim(), year = (row[iYear] || "").trim(), date = (row[iWatched] || row[iDate] || "").trim();
        if (!name || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return;
        const key = owned.get((name + "|" + year).toLowerCase()) || name + "|" + year;
        const rating = parseFloat(row[iRating]);
        const re = iRe >= 0 && /^yes$/i.test((row[iRe] || "").trim());
        (byKey[key] ||= []).push({ date, ...(Number.isFinite(rating) ? { rating } : {}), ...(re ? { rewatch: true } : {}) });
        n++; if (owned.has((name + "|" + year).toLowerCase())) mine++;
      });
      if (!n) { setLbMsg("No diary entries found in that file."); return; }
      D.importDiary(byKey); D.reconcileDiary(byKey);
      setLbMsg(`Imported ${n.toLocaleString()} diary entries: ${mine.toLocaleString()} for films on your shelf, ${(n - mine).toLocaleString()} for films you don't own. They're in your Diary now.`);
    };
    r.readAsText(file);
  };

  const downloadBackup = (data, name) => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = name; a.click();
    URL.revokeObjectURL(url);
  };
  const doExport = () => {
    downloadBackup(D.exportPayload(), "the-shelf-backup-" + todayISO() + ".json");
    setMsg("Backup exported. Keep the file somewhere outside Safari, like Files or iCloud Drive.");
  };
  const doImport = (e) => {
    const file = e.target.files[0]; if (!file) return;
    setPendingRestore(null);
    const r = new FileReader();
    r.onload = () => {
      try {
        const data = validateBackup(JSON.parse(r.result));
        const s = backupSummary(data);
        const preview = [`${s.films} film records`, `${s.watches} watches`, s.wishlist != null && `${s.wishlist} wishlist items`, s.deck != null && `${s.deck} on deck`, s.programs != null && `${s.programs} double features`, s.reviews && `${s.reviews} reviews and drafts`].filter(Boolean);
        setPendingRestore({ data, preview, safe: false });
        setMsg("");
      } catch (error) { setMsg(error instanceof SyntaxError ? "That file isn't valid JSON. Choose the .json file you exported." : error.message || "That file isn't a valid Shelf backup."); }
    };
    r.onerror = () => setMsg("That file couldn't be read. Try choosing it again.");
    r.readAsText(file);
    e.target.value = "";
  };
  const row = (label, n) => <div className="list-row"><span className="grow muted">{label}</span><span className="tnum">{n}</span></div>;

  return (
    <div className={bare ? "" : "page"} style={{ display: "flex", flexDirection: "column", gap: 28 }}>
      {!bare && <div className="page-head"><h1>Backup</h1></div>}
      {sync && <SyncPanel sync={sync} />}
      <section className="stat-section" style={{ gap: 0, marginTop: bare ? 0 : -14 }}>
        {row("Films", films.length)}
        {row("Added here", films.filter((f) => f.userAdded).length)}
        {row("Tagged", Object.values(D.userData).filter((u) => u.tags && u.tags.length).length)}
        {row("Custom posters", Object.values(D.userData).filter((u) => u.poster).length)}
        {row("Films with copy details", Object.values(D.userData).filter((u) => u.copies && u.copies.length).length)}
        {row("Watches logged here or imported", Object.values(D.watchLog).reduce((n, v) => n + entriesOf(v).length, 0))}
        {row("Wishlist", D.want.filter((w) => !w.bought).length)}
        {row("Double features saved", D.programs.length)}
      </section>

      <section className="stat-section">
        <div className="btn-row" style={{ flexDirection: "column" }}>
          <button className="btn btn-primary" style={{ height: 46, flex: "none" }} onClick={doExport}>Export backup</button>
          <button className="btn btn-outline" style={{ height: 46, flex: "none" }} onClick={() => fileRef.current.click()}>Restore from backup</button>
        </div>
        <input ref={fileRef} type="file" accept="application/json,.json" onChange={doImport} style={{ display: "none" }} />
        {pendingRestore && (
          <div style={{ display: "flex", flexDirection: "column", gap: 10, padding: 14, borderRadius: 10, background: "rgba(var(--hi-rgb), 0.07)" }}>
            <strong>Restore this Shelf backup?</strong>
            <span className="muted" style={{ fontSize: 13, lineHeight: 1.45 }}>{pendingRestore.preview.join(" · ")}</span>
            <span className="muted" style={{ fontSize: 13, lineHeight: 1.45 }}>Only fields in this backup will be replaced. Missing fields stay as they are.{sync?.on ? " Changes will also sync to the cloud." : ""}</span>
            <button className={"btn " + (pendingRestore.safe ? "btn-done" : "btn-outline")} style={{ height: 46 }} onClick={() => {
              downloadBackup(D.exportPayload(), "the-shelf-before-restore-" + todayISO() + ".json");
              setPendingRestore((p) => ({ ...p, safe: true }));
            }}>{pendingRestore.safe ? "Safety copy requested" : "Download current backup first"}</button>
            <div className="btn-row">
              <button className="btn btn-primary" disabled={!pendingRestore.safe} onClick={() => {
                D.importAll(pendingRestore.data);
                setPendingRestore(null);
                setMsg("Backup restored. Your previous data was requested as a download first.");
              }}>Restore backup</button>
              <button className="btn btn-outline" onClick={() => { setPendingRestore(null); setMsg("Restore cancelled. Nothing changed."); }}>Cancel</button>
            </div>
          </div>
        )}
        <span className="muted" style={{ fontSize: 13, lineHeight: 1.45 }}>{msg || (sync?.on
          ? "Sync keeps all of this in the cloud. An exported file is an extra copy you hold yourself."
          : "Tags, notes, poster choices, double features, films added here, the wishlist and watch log live only on this device. Export now and then, and always before clearing Safari.")}</span>
      </section>

      {sync?.on && <DayCopies sync={sync} makeSafetyCopy={() => downloadBackup(D.exportPayload(), "the-shelf-before-restore-" + todayISO() + ".json")} />}

      <section className="stat-section">
        <h2>Letterboxd diary</h2>
        <p className="muted sync-note">New entries from your Letterboxd diary (@j_ck) come in on their own whenever the app opens{(() => { const st = readJSON(LB_SEEN, null); return st?.at ? ", last checked " + new Date(st.at).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : ""; })()}. The feed only reaches back about 50 entries, so for older history:</p>
        <p className="muted sync-note">Bring in your whole diary, including films you don't own. On Letterboxd: Settings, Data, Export your data. Unzip it in Files, then choose <b>diary.csv</b> here.</p>
        <button className="btn btn-outline" style={{ height: 46 }} onClick={() => lbRef.current.click()}>Import diary.csv</button>
        <input ref={lbRef} type="file" accept=".csv,text/csv" onChange={doDiary} style={{ display: "none" }} />
        {lbMsg && <span className="muted" style={{ fontSize: 13, lineHeight: 1.45 }}>{lbMsg}</span>}
      </section>

      <p className="foot">Film data and images from TMDB. This product uses the TMDB API but is not endorsed or certified by TMDB.</p>
    </div>
  );
}
// The last 7 days of cloud copies. Restoring asks twice, since it replaces everything on every device.
function DayCopies({ sync, makeSafetyCopy }) {
  const [list, setList] = useState(null);
  const [state, setState] = useState("");
  const [arm, setArm] = useState(null);
  const [safe, setSafe] = useState(false);
  const load = () => { setState("loading"); sync.snapshots().then((l) => { setList(l); setState(""); }).catch((e) => setState(e.message)); };
  const restore = async (day) => {
    if (arm !== day) { setArm(day); setSafe(false); return; }
    if (!safe) return;
    setArm(null); setState("restoring");
    try { await sync.restoreDay(day); setState("Restored the copy from " + fmtDate(day) + ". It's saving to the cloud now."); }
    catch (e) { setState(e.message); }
  };
  return (
    <section className="stat-section">
      <h2>Earlier copies</h2>
      <p className="muted sync-note">The cloud keeps one copy per day for the last 7 days. If something got deleted or a bad import made a mess, put a day back.</p>
      {!list && <button className="btn btn-outline" style={{ height: 46 }} onClick={load} disabled={state === "loading"}>{state === "loading" ? "Loading…" : "Show the last 7 days"}</button>}
      {list && !list.length && <span className="muted" style={{ fontSize: 14 }}>No daily copies yet. The first one is saved with your next change.</span>}
      {list && list.map((c) => (
        <div key={c.day}>
          <div className="list-row">
            <span className="grow">{fmtDate(c.day)} <span className="muted tnum" style={{ fontSize: 13 }}>· {new Date(c.updatedAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })} · {Math.max(1, Math.round(c.size / 1024))} KB</span></span>
            <button className="link" style={{ fontSize: 15 }} onClick={() => {
              if (arm === c.day) { setArm(null); setSafe(false); }
              else restore(c.day);
            }}>{arm === c.day ? "Cancel" : "Restore"}</button>
          </div>
          {arm === c.day && <div className="btn-row" style={{ paddingBottom: 10 }}>
            <button className={"btn " + (safe ? "btn-done" : "btn-outline")} onClick={() => { makeSafetyCopy(); setSafe(true); }}>{safe ? "Safety copy requested" : "Download current backup"}</button>
            <button className="btn btn-primary" disabled={!safe} onClick={() => restore(c.day)}>Restore backup</button>
          </div>}
        </div>
      ))}
      {state && state !== "loading" && <span className="muted" style={{ fontSize: 13, lineHeight: 1.45 }}>{state === "restoring" ? "Restoring…" : state}</span>}
    </section>
  );
}
