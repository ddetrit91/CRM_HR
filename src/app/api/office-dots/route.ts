import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { loadOfficeDots } from '@/lib/office-dots';

export const dynamic = 'force-dynamic';

// The manager's mini-map. Times of marks are for the manager only, so employees get 403.
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return new NextResponse(null, { status: 401 });
  if (user.role !== 'admin') return new NextResponse(null, { status: 403 });
  return NextResponse.json({ dots: await loadOfficeDots() }, { headers: { 'Cache-Control': 'no-store' } });
}
