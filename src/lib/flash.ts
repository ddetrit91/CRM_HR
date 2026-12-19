// A short message that survives a redirect: the server action leaves it in a cookie, the Toaster shows it once.
export const FLASH_COOKIE = 'flash';
export type ToastKey =
  | 'employeeSaved' | 'clientSaved' | 'requestSaved' | 'assigned' | 'unassigned' | 'statusChanged' | 'reopened'
  | 'arrived' | 'returned' | 'left' | 'finished' | 'downloaded' | 'failed' | 'offline' | 'online';
export type Flash = { key: ToastKey; values?: Record<string, string> };

export function parseFlash(raw: string | undefined): Flash | null {
  if (!raw) return null;
  try {
    const f = JSON.parse(decodeURIComponent(raw));
    if (!f || typeof f.key !== 'string') return null;
    return Object.values(f.values ?? {}).every((v) => typeof v === 'string') ? f : null;
  } catch {
    return null;
  }
}
