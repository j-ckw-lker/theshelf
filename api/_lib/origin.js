// Shared by API functions (files under api/_lib are not deployed as endpoints).
// Only answer this app's own pages: stops other sites and casual scripts spending the daily lookup quota.
// (Browsers send Sec-Fetch-Site on every request; older ones fall back to Origin/Referer.) Not a lock: a determined
// script can fake these headers. Edge-cached answers are served without reaching this check, which is fine.
export const fromThisSite = (req) => {
  const site = req.headers["sec-fetch-site"];
  if (site) return site === "same-origin";
  const src = req.headers.origin || req.headers.referer || "";
  try { return !!src && new URL(src).host === req.headers.host; } catch { return false; }
};
