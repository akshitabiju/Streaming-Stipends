"use client";

import { useSyncExternalStore } from "react";

// One shared 10 Hz ticker for the whole page. Components subscribe through
// useSyncExternalStore, so there is a single interval no matter how many
// live figures are on screen, and it stops when nothing is listening.
let wall = 0;
let timer: ReturnType<typeof setInterval> | undefined;
const listeners = new Set<() => void>();

function subscribe(cb: () => void) {
  listeners.add(cb);
  if (!timer) {
    wall = Date.now();
    timer = setInterval(() => {
      wall = Date.now();
      listeners.forEach((l) => l());
    }, 100);
  }
  return () => {
    listeners.delete(cb);
    if (listeners.size === 0 && timer) {
      clearInterval(timer);
      timer = undefined;
    }
  };
}

/** The device clock in ms, refreshed 10x per second. 0 on the server and before the first tick. */
export const useWallNow = () => useSyncExternalStore(subscribe, () => wall, () => 0);
