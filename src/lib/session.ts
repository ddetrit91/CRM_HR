import { createHash } from 'node:crypto';
import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';

const COOKIE = 'session';
const MAX_AGE = 8 * 60 * 60;

function key() {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) throw new Error('SESSION_SECRET must be set (32+ chars) in .env.local');
  return new TextEncoder().encode(secret);
}

// Changes together with the password, so a reset signs out every older session.
export function passwordVersion(passwordHash: string) {
  return createHash('sha256').update(passwordHash).digest('base64url').slice(0, 16);
}

export async function createSession(userId: number, passwordHash: string) {
  const token = await new SignJWT({ v: passwordVersion(passwordHash) })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(String(userId))
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(key());
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: MAX_AGE,
  });
}

export async function readSession(): Promise<{ userId: number; version: string } | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key(), { algorithms: ['HS256'] });
    const id = Number(payload.sub);
    return Number.isInteger(id) ? { userId: id, version: String(payload.v ?? '') } : null;
  } catch {
    return null;
  }
}

export async function destroySession() {
  (await cookies()).delete(COOKIE);
}
