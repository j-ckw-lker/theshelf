import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App.jsx";
import { reloadToNew } from "./lib.js";

// If any screen throws, show a way out instead of a blank white page (an installed app has no refresh button).
// Your data is untouched: it lives in storage and the cloud, not in what crashed.
class Crash extends React.Component {
  state = { error: null };
  static getDerivedStateFromError(error) { return { error }; }
  componentDidCatch(error, info) { console.error("[shelf] crashed:", error, info?.componentStack); }
  render() {
    if (!this.state.error) return this.props.children;
    const msg = String(this.state.error?.message || this.state.error).slice(0, 200);
    return (
      <div className="crash">
        <h1>Something broke.</h1>
        <p>Your collection, tags and watch log are safe. This screen just tripped over something.</p>
        <button className="btn btn-primary" onClick={reloadToNew}>Reload</button>
        <button className="link" onClick={() => { try { sessionStorage.clear(); } catch {} location.href = "/"; }}>Go back to Home</button>
        <code>{msg}</code>
      </div>
    );
  }
}

// Offline support (public/sw.js). Production only, so local dev never serves stale files.
if ("serviceWorker" in navigator && import.meta.env.PROD) {
  window.addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch(() => {}));
  // Leaving the app is the moment for the worker to tidy its saved pictures: doing it holds up every picture on screen.
  document.addEventListener("visibilitychange", () => { if (document.hidden) navigator.serviceWorker.controller?.postMessage("tidy"); });
  // Ask the browser to keep the saved posters, banners and titles instead of evicting them when storage runs low (iOS honors this for installed apps).
  try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch {}
}

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <Crash>
      <App />
    </Crash>
  </React.StrictMode>
);
