"use client";

import { useEffect, useRef } from "react";

// Not in TypeScript's DOM types yet.
type CloseWatcher = { onclose: (() => void) | null; destroy: () => void };
declare global {
  interface Window {
    CloseWatcher?: new () => CloseWatcher;
  }
}

/**
 * Makes the Android back button close an open sheet instead of leaving the page.
 * It does not touch the browser history. Browsers without CloseWatcher (Safari,
 * Firefox) keep their normal back behavior.
 */
export function useCloseWatcher(open: boolean, onClose: () => void) {
  const latest = useRef(onClose);
  useEffect(() => {
    latest.current = onClose;
  });

  useEffect(() => {
    if (!open || !window.CloseWatcher) return;
    const watcher = new window.CloseWatcher();
    watcher.onclose = () => latest.current();
    return () => watcher.destroy();
  }, [open]);
}
