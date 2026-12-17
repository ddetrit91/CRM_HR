import { createHash, timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { maySee, parseBatch } from '@/lib/position-rules';
import { livePositions, recordPositions } from '@/lib/positions';

export const dynamic = 'force-dynamic';

const digest = (s: string) => createHash('sha256').update(s).digest();

// Sensors and the simulator send "Authorization: Bearer <POSITIONS_API_KEY>" (the key is in .env.local).
function hasDeviceKey(request: Request): boolean {
  const key = process.env.POSITIONS_API_KEY;
  const header = request.headers.get('authorization') ?? '';
  if (!key || key.length < 24 || !header.startsWith('Bearer ')) return false;
  return timingSafeEqual(digest(header.slice(7)), digest(key));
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
  if (!device) {
    const origin = request.headers.get('origin');
    if (origin && new URL(origin).host !== request.headers.get('host')) return new NextResponse(null, { status: 403 });
  }
  if (Number(request.headers.get('content-length') ?? 0) > 64_000) return new NextResponse(null, { status: 413 });
  const body = await request.json().catch(() => null);
  const points = parseBatch(body);
  if (!points) return NextResponse.json({ error: 'badRequest' }, { status: 400 });

  // a phone only knows its GPS, not the plan
  if (user && points.some((p) => p.kind !== 'geo')) return NextResponse.json({ error: 'badRequest' }, { status: 400 });
  const mine = points.map((p) => (user ? { ...p, employeeId: user.id, source: 'phone' as const } : p));
  if (mine.some((p) => p.employeeId === null)) return NextResponse.json({ error: 'employeeMissing' }, { status: 400 });
  return NextResponse.json(await recordPositions(mine));
}
