// Cloud backup and two-device sync through /api/sync (three-way merge in merge.js).
import { BACKUP_FIELDS, validateBackup } from "../backup-data.js";
import { useState, useEffect, useMemo, useRef } from "react";
import { store, readJSON, newId } from "../lib.js";
import { mergeDocs } from "../merge.js";
import { hasPersonalDeviceData } from "../sync-data.js";

// ─── SYNC ───────────────────────────────────────────────────────────────
// Keeps a copy of everything personal on the server (api/sync.js), locked with a passphrase:
// saves a moment after each change, checks for newer copies when the app opens or comes back,
// and merges when two devices both changed things. A new install just enters the passphrase.
export const SYNC_FIELDS = BACKUP_FIELDS;
export function useSync(D) {
  const payload = useMemo(() => Object.fromEntries(SYNC_FIELDS.map((k) => [k, D[k]])), SYNC_FIELDS.map((k) => D[k]));
  const json = useMemo(() => JSON.stringify(payload), [payload]);
  const payloadRef = useRef(payload); payloadRef.current = payload;
  const jsonRef = useRef(json); jsonRef.current = json;
  const [pass, setPass] = useState(() => store.get("shelf-sync-pass") || "");
  const [status, setStatus] = useState(() => ({ state: store.get("shelf-sync-pass") ? "idle" : "off", at: readJSON("shelf-sync-meta", {}).at || null }));
  const meta = useRef(readJSON("shelf-sync-meta", { version: null, at: null, synced: null }));
  const saveMeta = (m) => { meta.current = { ...meta.current, ...m }; store.set("shelf-sync-meta", JSON.stringify(meta.current)); };
  const adoptNext = useRef(false);   // the next local change came from the server: remember it as synced, don't send it back
  const choosing = useRef(null);     // first connect found data both here and in the cloud: wait for a decision
  const busy = useRef(false);
  const device = useMemo(() => { let d = store.get("shelf-device"); if (!d) { d = newId(); store.set("shelf-device", d); } return d; }, []);

  const api = async (method, body, p = pass, query = "") => {
    const r = await fetch("/api/sync" + query, { method, headers: { "x-shelf-pass": p, "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
    const j = await r.json().catch(() => null);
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
  const adopt = (data, extra) => { D.importAll(data); adoptNext.current = true; saveMeta(extra); };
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
          D.importAll(mergeDocs(merged, payloadRef.current, localAtMerge));
          saveMeta({ version: r.version, at: r.updatedAt, synced: JSON.stringify(merged) });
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
      if (!doc) { if (await hasPersonalDeviceData(payloadRef.current)) { saveMeta({ version: null, synced: null }); return push(); } return setStatus({ state: "ok", at: Date.now(), checked: Date.now() }); }
      if (doc.version !== meta.current.version) {
        const dirty = jsonRef.current !== meta.current.synced;
        if (!dirty) adopt(doc.data, { version: doc.version, at: doc.updatedAt });
        else {
          // The cloud's copy is now the common ancestor; save the merge even if it changed nothing here.
          D.importAll(mergeDocs(doc.data, payloadRef.current, baseDoc()));
          saveMeta({ version: doc.version, synced: JSON.stringify(doc.data) });
          pushSoon(1500);
        }
      } else if (jsonRef.current !== meta.current.synced) pushSoon(); // an earlier save failed or was skipped: retry it
      setStatus({ state: "ok", at: doc.updatedAt, checked: Date.now() });
    } catch (e) { busy.current = false; setStatus((s) => ({ ...s, state: "error", error: e.message })); }
  };

  // Save a moment after each change.
  useEffect(() => {
    if (!pass) return;
    if (adoptNext.current) { adoptNext.current = false; saveMeta({ synced: json }); return; }
    if (json === meta.current.synced || choosing.current) return;
    const t = setTimeout(push, 1500);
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
      if (!await hasPersonalDeviceData(local) && local === payloadRef.current) { adopt(doc.data, { version: doc.version, at: doc.updatedAt }); setPass(p); setStatus({ state: "ok", at: doc.updatedAt, restored: true }); return; }
      choosing.current = doc; setPass(p); setStatus({ state: "choose", doc });                  // both have data: ask
    } catch (e) { setStatus({ state: "off", error: e.message }); }
  };
  const choose = (mode) => {
    const doc = choosing.current; choosing.current = null;
    if (!doc) return;
    if (mode === "cloud") { adopt(doc.data, { version: doc.version, at: doc.updatedAt }); setStatus({ state: "ok", at: doc.updatedAt }); return; }
    if (mode === "merge") D.importAll(mergeDocs(doc.data, payloadRef.current));
    saveMeta({ version: doc.version, synced: null });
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
