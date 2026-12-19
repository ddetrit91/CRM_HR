import { createHash, timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { maySee, parseBatch } from '@/lib/position-rules';
import { livePositions, recordPositions } from '@/lib/positions';
import { phoneMayReport } from '@/lib/rate-limit';
import { fromAnotherSite, readLimited } from '@/lib/request-guard';
import { prolongSession } from '@/lib/session';

export const dynamic = 'force-dynamic';

const MAX_BODY = 64_000;
const digest = (s: string) => createHash('sha256').update(s).digest();

// Sensors and the simulator send "Authorization: Bearer <POSITIONS_API_KEY>" (the key is in .env.local).
function hasDeviceKey(request: Request): boolean {
  const key = process.env.POSITIONS_API_KEY;
  const header = request.headers.get('authorization') ?? '';
  if (!key || key.length < 24 || !header.startsWith('Bearer ')) return false;
  return timingSafeEqual(digest(header.slice(7)), digest(key));
}

function parseJson(bytes: Uint8Array): unknown {
  try {
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return null;
  }
}

// Who is where right now. Only people with an open day and a fresh report.
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return new NextResponse(null, { status: 401 });
  const positions = (await livePositions()).filter((p) => maySee(user, p));
  return NextResponse.json({ positions }, { headers: { 'Cache-Control': 'no-store' } });
}

// One report or { points: [...] }. A device key may report for anyone; a logged-in person only for themselves (phone GPS).
export async function POST(request: Request) {
  const device = hasDeviceKey(request);
  const user = device ? null : await getCurrentUser();
  if (!device && !user) return new NextResponse(null, { status: 401 });
  if (!device && fromAnotherSite(request.headers)) return new NextResponse(null, { status: 403 });
  const bytes = await readLimited(request, MAX_BODY);
  if (!bytes) return new NextResponse(null, { status: 413 });
  const points = parseBatch(parseJson(bytes));
  if (!points) return NextResponse.json({ error: 'badRequest' }, { status: 400 });

  // a phone only knows its GPS, not the plan, and where it is now: one point at a time
  if (user && (points.length > 1 || points[0].kind !== 'geo')) return NextResponse.json({ error: 'badRequest' }, { status: 400 });
  if (user && !phoneMayReport(user.id)) return new NextResponse(null, { status: 429 });
  const mine = points.map((p) => (user ? { ...p, employeeId: user.id, source: 'phone' as const } : { ...p, source: p.source === 'phone' ? ('sensor' as const) : p.source }));
  if (mine.some((p) => p.employeeId === null)) return NextResponse.json({ error: 'employeeMissing' }, { status: 400 });
  const result = await recordPositions(mine);
  // a working day is longer than a login session: while the phone reports, the person stays signed in
  if (user && result.saved) await prolongSession();
  return NextResponse.json(result);
}
