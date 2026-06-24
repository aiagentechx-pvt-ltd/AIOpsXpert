import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  
  // Exclude static files, API routes, and public paths from protection
  if (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/api') ||
    pathname.startsWith('/favicon.ico') ||
    pathname.startsWith('/login')
  ) {
    return NextResponse.next();
  }

  const tokenCookie = request.cookies.get('mms_authenticated');

  // If no token, redirect to login
  if (!tokenCookie || !tokenCookie.value) {
    return NextResponse.redirect(new URL('/login', request.url));
  }

  const menusCookie = request.cookies.get('mms_menus_v1');

  try {
    // Extract menu_permissions from cookie
    let menuPermissions: string[] = [];
    if (menusCookie && menusCookie.value) {
      menuPermissions = JSON.parse(decodeURIComponent(menusCookie.value));
    }
    
    // Always allow root access if logged in, otherwise check permissions
    if (pathname === '/') {
       return NextResponse.next();
    }

    // Check if the current pathname starts with any of the allowed paths
    // e.g. pathname "/work-orders/123" is allowed if "/work-orders" is in menuPermissions
    const isAllowed = menuPermissions.some((allowedPath: string) => 
       allowedPath !== '/' && pathname.startsWith(allowedPath)
    );

    if (!isAllowed) {
      // User is authenticated but does not have permission for this route. Redirect to dashboard.
      return NextResponse.redirect(new URL('/', request.url));
    }
    
    return NextResponse.next();
  } catch (error) {
    // If token parsing fails, redirect to login
    return NextResponse.redirect(new URL('/login', request.url));
  }
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - api (API routes)
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     */
    '/((?!api|_next/static|_next/image|favicon.ico).*)',
  ],
};
