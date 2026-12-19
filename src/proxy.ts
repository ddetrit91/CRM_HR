import { NextResponse, type NextRequest } from 'next/server';
import { contentPolicy } from '@/lib/security-headers';

// Every page gets its own nonce; Next.js reads it from the request header and puts it on its scripts.
export function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString('base64');
  const policy = contentPolicy(nonce, process.env.NODE_ENV === 'development');
  const headers = new Headers(request.headers);
  headers.set('x-nonce', nonce);
  headers.set('content-security-policy', policy);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set('content-security-policy', policy);
  return response;
}

// Pages only: the API answers with data and limits its own request size.
export const config = { matcher: ['/((?!api/|_next/static|_next/image|favicon.ico).*)'] };
