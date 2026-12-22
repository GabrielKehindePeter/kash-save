"use client";

import { useEffect } from "react";
import "@/lib/pwa"; // starts listening for the browser's install prompt as early as possible

/** Registers /sw.js in production. In development it would cache build files and get in the way. */
export default function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {});
  }, []);
  return null;
}
