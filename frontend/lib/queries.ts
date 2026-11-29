"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as React from "react";
import { api } from "@/lib/api";
import { reservationRange } from "@/lib/format";

const CLIENT_KEY = "green-charging-client-id";
const UUID = /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i;

const clientListeners = new Set<() => void>();
let currentClientId: string | undefined;
let clientReady = false;

export function generateClientId(): string {
  const webCrypto = globalThis.crypto;
  if (webCrypto && typeof webCrypto.randomUUID === "function") {
    return webCrypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  if (webCrypto && typeof webCrypto.getRandomValues === "function") {
    webCrypto.getRandomValues(bytes);
  } else {
    for (let index = 0; index < bytes.length; index++) {
      bytes[index] = Math.floor(Math.random() * 256);
    }
  }
  bytes[6] = (bytes[6]! & 0x0f) | 0x40;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function initClientId() {
  if (clientReady || typeof window === "undefined") return;
  clientReady = true;
  let id = window.localStorage.getItem(CLIENT_KEY);
  if (!id || !UUID.test(id)) {
    id = generateClientId();
    window.localStorage.setItem(CLIENT_KEY, id);
  }
  currentClientId = id;
}

function subscribeClient(listener: () => void) {
  clientListeners.add(listener);
  return () => {
    clientListeners.delete(listener);
  };
}

function getClientId() {
  initClientId();
  return currentClientId;
}

export function useClientId(): string | undefined {
  return React.useSyncExternalStore(
    subscribeClient,
    getClientId,
    () => undefined,
  );
}

export function useChargers() {
  return useQuery({ queryKey: ["chargers"], queryFn: api.chargers });
}

export function useEnergyMix() {
  return useQuery({ queryKey: ["energy-mix"], queryFn: () => api.mix(3) });
}

export function useChargingWindow(hours: number) {
  return useQuery({
    queryKey: ["charging-window", hours],
    queryFn: () => api.chargingWindow(hours),
  });
}

function useRange() {
  return React.useMemo(() => reservationRange(), []);
}

export function useReservations() {
  const range = useRange();
  return useQuery({
    queryKey: ["reservations", range.from, range.to],
    queryFn: () => api.reservations(range.from, range.to),
  });
}

export function useMyReservations(clientId?: string) {
  const range = useRange();
  return useQuery({
    queryKey: ["my-reservations", clientId, range.from, range.to],
    queryFn: () => api.reservations(range.from, range.to, clientId),
    enabled: Boolean(clientId),
  });
}

function useInvalidateReservations() {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: ["reservations"] });
    void queryClient.invalidateQueries({ queryKey: ["my-reservations"] });
  };
}

export function useCreateReservation() {
  const invalidate = useInvalidateReservations();
  return useMutation({
    mutationFn: api.createReservation,
    onSuccess: invalidate,
  });
}

export function useCancelReservation() {
  const invalidate = useInvalidateReservations();
  return useMutation({
    mutationFn: ({ id, clientId }: { id: string; clientId: string }) =>
      api.cancelReservation(id, clientId),
    onSuccess: invalidate,
  });
}
