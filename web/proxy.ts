import { NextResponse, type NextRequest } from 'next/server';

// Signed-in visitors skip the landing page and go straight to the app. Only checks that a
// Better Auth session cookie exists (no API call): an expired one just lands on /home signed out.
export function proxy(request: NextRequest) {
  const signedIn =
    request.cookies.has('better-auth.session_token') || request.cookies.has('__Secure-better-auth.session_token');
  if (signedIn) return NextResponse.redirect(new URL('/home', request.url));
}

export const config = { matcher: '/' };
