import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { loadCityMap } from '@/lib/city-map';

export const dynamic = 'force-dynamic';

// People outside the office and open requests. An employee gets only themselves and their own requests.
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return new NextResponse(null, { status: 401 });
  return NextResponse.json(await loadCityMap(user), { headers: { 'Cache-Control': 'no-store' } });
}
