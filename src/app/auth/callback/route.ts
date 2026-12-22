import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const rawNext = searchParams.get('next') ?? '/dashboard';
  const next = rawNext.startsWith('/') && !rawNext.startsWith('//') ? rawNext : '/dashboard';

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const prefix = url ? `sb-${new URL(url).hostname.split('.')[0]}-auth-token` : null;

  const clearCookies = (response: NextResponse, includeSession: boolean) => {
    if (!prefix) return;
    for (const { name } of request.cookies.getAll()) {
      const isSession = name === prefix || name.startsWith(`${prefix}.`);
      const isVerifier = name.startsWith(`${prefix}-`) && name.endsWith('-code-verifier');
      if (isVerifier || (includeSession && isSession)) {
        response.cookies.set(name, '', { path: '/', maxAge: 0 });
      }
    }
  };

  if (code && url && key) {
    const response = NextResponse.redirect(`${origin}${next}`);
    const supabase = createServerClient(url, key, {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          for (const { name, value, options } of cookiesToSet) {
            response.cookies.set(name, value, options);
          }
        },
      },
    });

    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      clearCookies(response, false);
      return response;
    }
  }

  const failed = NextResponse.redirect(`${origin}/login?error=auth_failed`);
  // Clear stale PKCE cookies, and stale session cookies only if a code exchange was attempted.
  clearCookies(failed, Boolean(code));
  return failed;
}
