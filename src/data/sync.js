// Cloud backup and two-device sync through /api/sync (three-way merge in merge.js).
import { BACKUP_FIELDS, validateBackup } from "./backup-data.js";
import { useState, useEffect, useMemo, useRef } from "react";
import { flushSync } from "react-dom";
import { store, readJSON, newId } from "../lib.js";
import { mergeDocs } from "./merge.js";
import { hasUnsaved, onUnsaved } from "./saves.js";
import { hasPersonalData } from "./sync-data.js";
import { feedWatches } from "../services/letterboxd.js";

// ─── SYNC ───────────────────────────────────────────────────────────────
// Keeps a copy of everything personal on the server (api/sync.js), locked with a passphrase:
// saves a moment after each change, checks for newer copies when the app opens or comes back,
// and merges when two devices both changed things. A new install just enters the passphrase.
const SYNC_FIELDS = BACKUP_FIELDS;
const PATIENCE = 20e3;   // a request that hangs (bad signal, the app frozen mid-request) must not block every later sync
export function useSync(D) {
  const payload = useMemo(() => Object.fromEntries(SYNC_FIELDS.map((k) => [k, D[k]])), SYNC_FIELDS.map((k) => D[k]));
  const json = useMemo(() => JSON.stringify(payload), [payload]);
  const payloadRef = useRef(payload); payloadRef.current = payload;
  const jsonRef = useRef(json); jsonRef.current = json;
  const [pass, setPass] = useState(() => store.get("shelf-sync-pass") || "");
  const [status, setStatus] = useState(() => ({ state: store.get("shelf-sync-pass") ? "idle" : "off", at: readJSON("shelf-sync-meta", {}).at || null }));
  const meta = useRef(readJSON("shelf-sync-meta", { version: null, at: null, synced: null }));
  // On the device, meta may lag behind the data but never run ahead of it: after a restart, older data beside a newer meta
  // looks like an edit made here and would be sent over the cloud's newer copy. So it waits until the data is really saved.
  const storeMeta = () => { if (!hasUnsaved()) store.set("shelf-sync-meta", JSON.stringify(meta.current)); };
  const saveMeta = (m) => { meta.current = { ...meta.current, ...m }; storeMeta(); };
  useEffect(() => onUnsaved(storeMeta), []);
  const choosing = useRef(null);     // first connect found data both here and in the cloud: wait for a decision
  const busy = useRef(false);
  const device = useMemo(() => { let d = store.get("shelf-device"); if (!d) { d = newId(); store.set("shelf-device", d); } return d; }, []);

  const api = async (method, body, p = pass, query = "") => {
    const stop = new AbortController(), t = setTimeout(() => stop.abort(), PATIENCE);
    let r, j;
    try {
      r = await fetch("/api/sync" + query, { method, signal: stop.signal, headers: { "x-shelf-pass": p, "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
      j = await r.json().catch(() => null);
    } catch (e) { throw stop.signal.aborted ? new Error("Sync took too long to answer.") : e; } finally { clearTimeout(t); }
    if (stop.signal.aborted) throw new Error("Sync took too long to answer.");
    const checkedDoc = (doc) => {
      if (!doc || !Number.isInteger(doc.version) || !Number.isFinite(doc.updatedAt)) throw new Error("Sync returned an invalid cloud copy.");
      return { ...doc, data: validateBackup(doc.data) };
    };
    if (r.status === 409) return { conflict: checkedDoc(j?.doc) };
    if (!r.ok) throw new Error(j?.error || "Couldn't reach sync (" + r.status + ").");
    if (!j || typeof j !== "object") throw new Error("Sync returned an invalid response.");
    if (method === "GET" && query !== "?snapshots=1") {
      if (!Object.hasOwn(j, "doc")) throw new Error("Sync returned no cloud copy information.");
      if (j.doc !== null) return { ...j, doc: checkedDoc(j.doc) };
    }
    return j;
  };
  // Bring a copy in: the data first, rendered and saved at once, then what sync knows about it. `synced` is what the cloud
  // has: this very copy, unless the caller says otherwise because it holds edits still to be sent.
  const adopt = (data, m) => { flushSync(() => D.importAll(data)); saveMeta({ synced: jsonRef.current, ...m }); };
  // A cloud copy as it stands. If an older build saved it without some fields, what's here fills them in and still has to be sent.
  const adoptDoc = (doc) => adopt(doc.data, { version: doc.version, at: doc.updatedAt, ...(SYNC_FIELDS.every((k) => k in doc.data) ? {} : { synced: JSON.stringify(doc.data) }) });
  // The last copy this device and the cloud agreed on: what a three-way merge compares against to spot deletions.
  const baseDoc = () => { try { return meta.current.synced ? JSON.parse(meta.current.synced) : null; } catch { return null; } };

  // A save asked for while another is in flight is skipped, so every save ends by checking for edits made meanwhile.
  const pushRef = useRef(null);
  const pushSoon = (ms = 300) => setTimeout(() => { if (pass && jsonRef.current !== meta.current.synced) pushRef.current?.(); }, ms);
  const push = async () => {
    if (!pass || busy.current || choosing.current) return;
    busy.current = true; setStatus((s) => ({ ...s, state: "syncing" }));
    const sentJson = jsonRef.current;
    let ok = false;
    try {
      let r = await api("PUT", { data: payloadRef.current, base: meta.current.version, device });
      if (r.conflict) {
        // Another device saved first: fold its changes in, then save the combined copy.
        const localAtMerge = payloadRef.current;
        const merged = mergeDocs(r.conflict.data, localAtMerge, baseDoc());
        r = await api("PUT", { data: merged, base: r.conflict.version, device });
        if (r.conflict) throw new Error("Changes are arriving from another device. Tap Sync now.");
        if (jsonRef.current === sentJson) adopt(merged, { version: r.version, at: r.updatedAt });
        else {
          // Edited during the round trip: keep those edits on top of the saved merge, and save again.
          adopt(mergeDocs(merged, payloadRef.current, localAtMerge), { version: r.version, at: r.updatedAt, synced: JSON.stringify(merged) });
        }
      } else saveMeta({ version: r.version, at: r.updatedAt, synced: sentJson });
      setStatus({ state: "ok", at: r.updatedAt, checked: Date.now() });
      ok = true;
    } catch (e) { setStatus((s) => ({ ...s, state: "error", error: e.message })); }
    busy.current = false;
    if (ok) pushSoon();
  };
  pushRef.current = push;

  const pull = async () => {
    if (!pass || busy.current || choosing.current) return;
    busy.current = true; setStatus((s) => ({ ...s, state: "syncing" }));
    try {
      const { doc } = await api("GET");
      busy.current = false;
      if (!doc) { if (hasPersonalData(payloadRef.current)) { saveMeta({ version: null, synced: null }); return push(); } return setStatus({ state: "ok", at: Date.now(), checked: Date.now() }); }
      if (doc.version !== meta.current.version) {
        const dirty = jsonRef.current !== meta.current.synced;
        if (!dirty) { adoptDoc(doc); pushSoon(1500); }
        else {
          // The cloud's copy is now the common ancestor; save the merge even if it changed nothing here.
          adopt(mergeDocs(doc.data, payloadRef.current, baseDoc()), { version: doc.version, synced: JSON.stringify(doc.data) });
          pushSoon(1500);
        }
      } else if (jsonRef.current !== meta.current.synced) pushSoon(); // an earlier save failed or was skipped: retry it
      setStatus({ state: "ok", at: doc.updatedAt, checked: Date.now() });
    } catch (e) { busy.current = false; setStatus((s) => ({ ...s, state: "error", error: e.message })); }
  };

  // Save a moment after each change.
  useEffect(() => {
    if (!pass || json === meta.current.synced || choosing.current) return;
    const t = pushSoon(1500);
    return () => clearTimeout(t);
  }, [json, pass]);

  // Check for a newer copy on launch and whenever the app comes back to the foreground.
  useEffect(() => {
    if (!pass) return;
    pull();
    const onVis = () => document.visibilityState === "visible" && pull();
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [pass]);

  const connect = async (p) => {
    setStatus({ state: "syncing" });
    try {
      const { doc } = await api("GET", null, p);
      store.set("shelf-sync-pass", p);
      if (!doc) { saveMeta({ version: null, synced: null }); setPass(p); return; }               // empty cloud: this phone uploads
      const local = payloadRef.current;
      if (!hasPersonalData(local, feedWatches())) {
        // Nothing of yours here yet, at most what the Letterboxd feed just brought in: no question to ask, and those join the cloud's.
        const fed = { ...doc.data, watchLog: local.watchLog, reviews: local.reviews };
        adopt(mergeDocs(doc.data, fed), { version: doc.version, at: doc.updatedAt, synced: JSON.stringify(doc.data) }); setPass(p);
        setStatus({ state: "ok", at: doc.updatedAt, restored: true });
        return;
      }
      choosing.current = doc; setPass(p); setStatus({ state: "choose", doc });                  // both have data: ask
    } catch (e) { setStatus({ state: "off", error: e.message }); }
  };
  const choose = (mode) => {
    const doc = choosing.current; choosing.current = null;
    if (!doc) return;
    if (mode === "cloud") { adoptDoc(doc); setStatus({ state: "ok", at: doc.updatedAt }); return; }
    const m = { version: doc.version, synced: null };
    if (mode === "merge") adopt(mergeDocs(doc.data, payloadRef.current), m); else saveMeta(m);
    setStatus({ state: "syncing" });
    setTimeout(push, 50);
  };
  const disconnect = () => {
    store.set("shelf-sync-pass", ""); store.set("shelf-sync-meta", "");
    meta.current = { version: null, at: null, synced: null }; choosing.current = null;
    setPass(""); setStatus({ state: "off" });
  };
  // The cloud keeps one copy per day for a week (api/sync.js). Restoring one replaces everything here, then saves.
  const snapshots = () => api("GET", null, pass, "?snapshots=1").then((j) => j.snapshots || []);
  const restoreDay = async (day) => {
    const { doc } = await api("GET", null, pass, "?snapshot=" + day);
    if (!doc?.data) throw new Error("That copy is empty.");
    D.importAll(doc.data);
  };
  return { on: !!pass, pass, status, connect, choose, disconnect, snapshots, restoreDay, syncNow: () => (jsonRef.current !== meta.current.synced ? push() : pull()) };
}
