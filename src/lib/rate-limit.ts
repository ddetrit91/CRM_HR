// Simple in-memory brake against password guessing (per login). Resets on restart.
const WINDOW_MS = 10 * 60 * 1000;
const MAX_FAILS = 5;
const fails = new Map<string, number[]>();

function recent(key: string, now: number) {
  const list = (fails.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
  fails.set(key, list);
  return list;
}

export function isBlocked(key: string, now = Date.now()) {
  return recent(key.toLowerCase(), now).length >= MAX_FAILS;
}

export function registerFail(key: string, now = Date.now()) {
  recent(key.toLowerCase(), now).push(now);
}

export function clearFails(key: string) {
  fails.delete(key.toLowerCase());
}
