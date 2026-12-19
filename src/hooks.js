// Small React hooks shared across the app.
import { useRef, useCallback } from "react";

// A callback whose identity never changes but always runs the latest code, so memoized tabs
// don't re-render just because the parent made a new function.
export function useEvent(fn) {
  const ref = useRef(fn);
  ref.current = fn;
  return useCallback((...args) => ref.current(...args), []);
}
