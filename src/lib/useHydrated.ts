"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/**
 * False during server render and before hydration, true once React is running in the browser.
 * Use it to keep forms from being submitted natively (a full page reload) before their JS handlers exist.
 */
export function useHydrated() {
  return useSyncExternalStore(subscribe, () => true, () => false);
}
