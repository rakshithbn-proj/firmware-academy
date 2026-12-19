"use client";

import { useEffect } from "react";

/** Registers /sw.js in production builds (dev HMR and service workers don't mix well). */
export function ServiceWorkerRegistration() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {
      /* non-fatal: app works without offline support */
    });
  }, []);
  return null;
}
