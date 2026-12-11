"use client";

import { useRef, type ReactNode } from "react";
import { Provider } from "react-redux";
import { makeStore, type AppStore } from "@/store/store";

interface StoreProviderProps {
  children: ReactNode;
}

/**
 * Minimal client-side Redux Provider using a ref-initialized store factory.
 * Guarantees each browser session holds a single Redux store while SSR
 * never shares state between concurrent users.
 */
export function StoreProvider({ children }: StoreProviderProps) {
  const storeRef = useRef<AppStore | null>(null);
  if (!storeRef.current) {
    storeRef.current = makeStore();
  }

  return <Provider store={storeRef.current}>{children}</Provider>;
}
