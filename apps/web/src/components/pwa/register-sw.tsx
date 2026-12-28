"use client";

import { useEffect } from "react";

/** Registers the service worker in production only, so dev never serves stale cached pages. */
export function RegisterServiceWorker() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;

    if (process.env.NODE_ENV !== "production") {
      void navigator.serviceWorker.getRegistrations().then((registrations) => {
        registrations.forEach((registration) => void registration.unregister());
      });
      return;
    }

    // Con la app ya lista, baja las imágenes que falten para usarla sin señal.
    navigator.serviceWorker
      .register("/sw.js")
      .then(() => navigator.serviceWorker.ready)
      .then((registration) => registration.active?.postMessage("save-gear"))
      .catch(() => undefined);
  }, []);

  return null;
}
