"use client";

import { createContext, createElement, useContext, useEffect, useState, type ReactNode } from "react";
import type { CoinWallet } from "@/lib/coins";

export type Me = {
  id?: string;
  email: string;
  name: string;
  orgId: string;
  orgName: string;
  role: string;
  platformRole: string;
  contractorId?: string | null;
  permissions?: string[];
  wallet?: CoinWallet | null;
};

const ME_STORAGE_KEY = "depoii:me-v1";
const MeContext = createContext<Me | null | undefined>(undefined);

let cachedMe: Me | null = null;
let mePromise: Promise<Me | null> | null = null;
let hasValidatedSession = false;
const listeners = new Set<(me: Me | null) => void>();

function readStoredMe(): Me | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(ME_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Me | null;
    if (!parsed || typeof parsed !== "object" || typeof parsed.email !== "string") {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function writeStoredMe(next: Me | null) {
  if (typeof window === "undefined") return;
  try {
    if (next) {
      window.localStorage.setItem(ME_STORAGE_KEY, JSON.stringify(next));
    } else {
      window.localStorage.removeItem(ME_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota or private-browsing errors.
  }
}

function notifyListeners(next: Me | null) {
  for (const fn of listeners) fn(next);
}

export function MeProvider({
  initialMe,
  children,
}: {
  initialMe: Me | null;
  children: ReactNode;
}) {
  if (typeof window !== "undefined" && initialMe && !hasValidatedSession) {
    cachedMe = initialMe;
    hasValidatedSession = true;
    writeStoredMe(initialMe);
  }

  useEffect(() => {
    if (initialMe) {
      cachedMe = initialMe;
      hasValidatedSession = true;
      writeStoredMe(initialMe);
      notifyListeners(initialMe);
    }
  }, [initialMe]);

  return createElement(MeContext.Provider, { value: initialMe }, children);
}

export function fetchMe(force = false): Promise<Me | null> {
  if (cachedMe && !force && hasValidatedSession) return Promise.resolve(cachedMe);
  if (mePromise && !force) return mePromise;

  mePromise = fetch("/api/auth/me")
    .then((res) => (res.ok ? res.json() : null))
    .then((body: Me | null) => {
      hasValidatedSession = true;
      cachedMe = body;
      mePromise = null;
      writeStoredMe(body);
      notifyListeners(body);
      return body;
    })
    .catch(() => {
      mePromise = null;
      return cachedMe;
    });

  return mePromise;
}

export function invalidateMeCache() {
  cachedMe = null;
  mePromise = null;
  hasValidatedSession = false;
  writeStoredMe(null);
}

export async function refreshMe(): Promise<Me | null> {
  cachedMe = null;
  mePromise = null;
  hasValidatedSession = false;
  return fetchMe(true);
}

export function useMe() {
  const initialFromServer = useContext(MeContext);
  const [me, setMe] = useState<Me | null>(() => {
    if (typeof window === "undefined") {
      return initialFromServer ?? null;
    }
    return cachedMe ?? initialFromServer ?? null;
  });

  useEffect(() => {
    let cancel = false;
    const listener = (next: Me | null) => {
      if (!cancel) setMe(next);
    };
    listeners.add(listener);

    if (!cachedMe) {
      if (initialFromServer) {
        cachedMe = initialFromServer;
        hasValidatedSession = true;
        writeStoredMe(initialFromServer);
        setMe(initialFromServer);
      } else {
        const stored = readStoredMe();
        if (stored) {
          cachedMe = stored;
          setMe(stored);
        }
      }
    }

    if (!hasValidatedSession) {
      fetchMe().then((body) => {
        if (!cancel) setMe(body);
      });
    }

    return () => {
      cancel = true;
      listeners.delete(listener);
    };
  }, [initialFromServer]);

  return me;
}
