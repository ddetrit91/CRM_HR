import { createHash, randomUUID } from 'node:crypto';
import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';
import { closeSession, isSessionOpen, openSession } from './session-store';

const COOKIE = 'session';
const MAX_AGE = 8 * 60 * 60;
const LONGEST = 16 * 60 * 60; // a phone can prolong a session, but not past this

function key() {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) throw new Error('SESSION_SECRET must be set (32+ chars) in .env.local');
  return new TextEncoder().encode(secret);
}

// Changes together with the password, so a reset signs out every older session.
export function passwordVersion(passwordHash: string) {
  return createHash('sha256').update(passwordHash).digest('base64url').slice(0, 16);
}

async function setCookie(s: { id: string; userId: number; version: string }) {
  const token = await new SignJWT({ v: s.version })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(String(s.userId))
    .setJti(s.id)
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

export async function createSession(userId: number, passwordHash: string) {
  await destroySession(); // whoever was signed in here before
  const id = randomUUID();
  await openSession(id, userId, LONGEST);
  await setCookie({ id, userId, version: passwordVersion(passwordHash) });
}

// Gives a session older than an hour its full length again. Only call it for a user already checked by getCurrentUser.
export async function prolongSession(now = Date.now()) {
  const s = await readSession();
  if (s && now / 1000 - s.issuedAt > 3600) await setCookie(s);
}

type Session = { id: string; userId: number; version: string; issuedAt: number };

export async function readSession(): Promise<Session | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key(), { algorithms: ['HS256'] });
    const userId = Number(payload.sub);
    const id = payload.jti ?? '';
    if (!Number.isInteger(userId) || !(await isSessionOpen(id, userId))) return null;
    return { id, userId, version: String(payload.v ?? ''), issuedAt: payload.iat ?? 0 };
  } catch {
    return null;
  }
}

export async function destroySession() {
  const s = await readSession();
  if (s) await closeSession(s.id);
  (await cookies()).delete(COOKIE);
}
