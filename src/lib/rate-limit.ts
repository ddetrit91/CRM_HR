// In-memory brakes. They reset when the site restarts.
const WINDOW_MS = 10 * 60 * 1000;
export const LOCAL = 'local'; // the visitor sits at this computer, not behind the temporary link

// Failed sign-ins: per address + login, per address, and for everybody from the internet together.
// The login alone is never blocked, or a stranger could lock the manager out by typing wrong passwords.
// The common limit does not touch this computer, so the office can always sign in here.
const MAX_PAIR = 5;
const MAX_ADDRESS = 20;
const MAX_REMOTE = 100;
const fails = new Map<string, number[]>();

function limits(address: string, login: string): [string, number][] {
  return [
    [`pair ${address} ${login.toLowerCase()}`, MAX_PAIR],
    [`address ${address}`, MAX_ADDRESS],
    ...(address === LOCAL ? [] : [['remote', MAX_REMOTE] as [string, number]]),
  ];
}

function dropOld(now: number) {
  for (const [key, times] of fails) {
    const fresh = times.filter((t) => now - t < WINDOW_MS);
    if (fresh.length) fails.set(key, fresh);
    else fails.delete(key);
  }
}

// Counts the attempt at once, before the password is checked, so parallel guesses cannot slip past. False: refused.
export function startLogin(address: string, login: string, now = Date.now()): boolean {
  dropOld(now);
  const keys = limits(address, login);
  if (keys.some(([key, max]) => (fails.get(key)?.length ?? 0) >= max)) return false;
  for (const [key] of keys) fails.set(key, [...(fails.get(key) ?? []), now]);
  return true;
}

// The password was right: this attempt no longer counts, and the person starts with a clean slate.
export function loginSucceeded(address: string, login: string) {
  const [[pair], ...shared] = limits(address, login);
  fails.delete(pair);
  for (const [key] of shared) fails.get(key)?.pop();
}

// A phone reports every 5 seconds; anything much faster only fills the database.
const PHONE_MS = 2000;
const lastReport = new Map<number, number>();

export function phoneMayReport(employeeId: number, now = Date.now()): boolean {
  if (now - (lastReport.get(employeeId) ?? -Infinity) < PHONE_MS) return false;
  lastReport.set(employeeId, now);
  return true;
}
