import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { loadTrack } from '@/lib/track';

export const dynamic = 'force-dynamic';

// The person followed by phone: place, last signal and today's way. For the manager only.
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return new NextResponse(null, { status: 401 });
  if (user.role !== 'admin') return new NextResponse(null, { status: 403 });
  return NextResponse.json(await loadTrack(), { headers: { 'Cache-Control': 'no-store' } });
}
