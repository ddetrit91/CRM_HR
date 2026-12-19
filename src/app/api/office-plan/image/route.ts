import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { contentType, deleteImage, detectImage, MAX_IMAGE_BYTES, readImage, saveImage } from '@/lib/plan-image';
import { getPlanImageFile, setPlanImage } from '@/lib/office-plan';
import { fromAnotherSite, readLimited } from '@/lib/request-guard';

export const dynamic = 'force-dynamic';
const FORM_EXTRA = 10_000; // the form around the picture

export async function GET() {
  if (!(await getCurrentUser())) return new NextResponse(null, { status: 401 });
  const file = await getPlanImageFile();
  const type = file ? contentType(file) : null;
  const bytes = file ? await readImage(file) : null;
  if (!file || !type || !bytes) return new NextResponse(null, { status: 404 });
  return new NextResponse(new Uint8Array(bytes), {
    headers: {
      'Content-Type': type,
      'Cache-Control': 'private, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

async function adminOnly(request: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== 'admin') return new NextResponse(null, { status: 403 });
  if (fromAnotherSite(request.headers)) return new NextResponse(null, { status: 403 });
  return null;
}

export async function POST(request: Request) {
  const denied = await adminOnly(request);
  if (denied) return denied;
  const body = await readLimited(request, MAX_IMAGE_BYTES + FORM_EXTRA);
  if (!body) return NextResponse.json({ error: 'imageTooBig' }, { status: 413 });
  const form = await new Response(body, { headers: { 'content-type': request.headers.get('content-type') ?? '' } }).formData().catch(() => null);
  const file = form?.get('image');
  if (!(file instanceof File)) return NextResponse.json({ error: 'imageMissing' }, { status: 400 });
  if (file.size > MAX_IMAGE_BYTES) return NextResponse.json({ error: 'imageTooBig' }, { status: 413 });
  const bytes = new Uint8Array(await file.arrayBuffer());
  const ext = detectImage(bytes);
  if (!ext) return NextResponse.json({ error: 'imageType' }, { status: 415 });
  const name = await saveImage(bytes, ext);
  await deleteImage(await setPlanImage(name));
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request) {
  const denied = await adminOnly(request);
  if (denied) return denied;
  await deleteImage(await setPlanImage(null));
  return NextResponse.json({ ok: true });
}
