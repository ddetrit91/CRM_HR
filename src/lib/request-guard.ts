// Checks of an incoming request, before anything in it is trusted.
import { isIPv6 } from 'node:net';
import { LOCAL } from './rate-limit';

// The site listens on this computer only, so the header can come only from the temporary link (Cloudflare writes it itself).
// One home usually has a whole /64 of IPv6 addresses: they count as one.
export function visitorAddress(headers: Headers): string {
  const ip = headers.get('cf-connecting-ip')?.trim().slice(0, 64);
  if (!ip) return LOCAL;
  if (!isIPv6(ip)) return ip;
  const [head, tail] = ip.toLowerCase().split('::');
  const left = head ? head.split(':') : [];
  if (tail === undefined) return left.slice(0, 4).join(':');
  const right = tail ? tail.split(':') : [];
  const zeros = Array(Math.max(0, 8 - left.length - right.length)).fill('0');
  return [...left, ...zeros, ...right].slice(0, 4).join(':');
}

// The session cookie is SameSite=Lax; this also refuses posts made by pages of other sites.
export function fromAnotherSite(headers: Headers): boolean {
  const origin = headers.get('origin');
  if (!origin) return false;
  return !URL.canParse(origin) || new URL(origin).host !== headers.get('host');
}

// Counts what really arrives: content-length may be missing or untrue. Null: too big.
export async function readLimited(request: Request, max: number): Promise<Uint8Array<ArrayBuffer> | null> {
  if (Number(request.headers.get('content-length') ?? 0) > max) return null;
  const reader = request.body?.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (reader) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > max) {
      await reader.cancel().catch(() => undefined);
      return null;
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let at = 0;
  for (const c of chunks) {
    bytes.set(c, at);
    at += c.length;
  }
  return bytes;
}
