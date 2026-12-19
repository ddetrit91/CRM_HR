'use client';

import { createContext, useContext, useState, type ReactNode } from 'react';

// Who is picked: the same person is highlighted in the list and on the office model.
const Picked = createContext<{ id: number | null; pick: (id: number) => void }>({ id: null, pick: () => {} });
export const usePick = () => useContext(Picked);

export function PickProvider({ children }: { children: ReactNode }) {
  const [id, setId] = useState<number | null>(null);
  return <Picked.Provider value={{ id, pick: (next) => setId((v) => (v === next ? null : next)) }}>{children}</Picked.Provider>;
}

export function PickRow({ id, className = '', children }: { id: number; className?: string; children: ReactNode }) {
  const { id: picked, pick } = usePick();
  return (
    <button type="button" aria-pressed={picked === id} onClick={() => pick(id)} className={`row-btn ${className}`}>{children}</button>
  );
}
