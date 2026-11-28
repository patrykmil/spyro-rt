"use client";

import * as React from "react";

export type LocationState = {
  status: "idle" | "pending" | "granted" | "denied";
  latitude?: number;
  longitude?: number;
};

const STORAGE_KEY = "green-charging-location";
const DEFAULT: LocationState = { status: "idle" };
const listeners = new Set<() => void>();
let state = DEFAULT;
let cachedRaw: string | null = null;

function parse(raw: string | null): LocationState {
  if (!raw) return DEFAULT;
  try {
    const value = JSON.parse(raw) as Partial<LocationState>;
    if (
      value.status === "granted" &&
      typeof value.latitude === "number" &&
      typeof value.longitude === "number"
    ) {
      return {
        status: "granted",
        latitude: value.latitude,
        longitude: value.longitude,
      };
    }
    if (value.status === "denied") return { status: "denied" };
  } catch {
    // A broken stored value behaves like no location.
  }
  return DEFAULT;
}

function getSnapshot() {
  if (typeof window === "undefined") return DEFAULT;
  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    state = parse(raw);
  }
  return state;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function update(next: LocationState) {
  state = next;
  cachedRaw = JSON.stringify(next);
  window.localStorage.setItem(STORAGE_KEY, cachedRaw);
  for (const listener of listeners) listener();
}

export function useUserLocation(): LocationState {
  return React.useSyncExternalStore(subscribe, getSnapshot, () => DEFAULT);
}

export function requestLocation(force = false) {
  getSnapshot();
  if (state.status === "pending" || state.status === "granted") return;
  if (!force && state.status !== "idle") return;
  if (typeof navigator === "undefined" || !navigator.geolocation) {
    update({ status: "denied" });
    return;
  }
  update({ status: "pending" });
  navigator.geolocation.getCurrentPosition(
    (position) =>
      update({
        status: "granted",
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
      }),
    () => update({ status: "denied" }),
    { timeout: 10_000, maximumAge: 10 * 60_000 },
  );
}
