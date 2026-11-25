import NextAuth from 'next-auth'
import { authConfig } from '@/auth.config'
import { NextResponse } from 'next/server'

const { auth } = NextAuth(authConfig)

export default auth((req) => {
  const { pathname } = req.nextUrl

  if (pathname === '/admin') {
    return NextResponse.redirect(new URL('/admin/overview', req.url))
  }

  if (pathname.startsWith('/admin/login') || pathname.startsWith('/admin/share/')) {
    return NextResponse.next()
  }

  if (!req.auth) {
    const loginUrl = new URL('/admin/login', req.url)
    // Keep the query so emailed links (e.g. a Finance password reset token) survive the sign-in.
    loginUrl.searchParams.set('callbackUrl', pathname + req.nextUrl.search)
    // The pixel on the login page reads the ChatGPT ad click id from its own URL.
    const clickId = req.nextUrl.searchParams.get('oppref')
    if (clickId) loginUrl.searchParams.set('oppref', clickId)
    return NextResponse.redirect(loginUrl)
  }

  // Server layouts and API guards resolve current roles from the database.
  // Edge middleware only checks whether a signed session cookie is present.
  return NextResponse.next()
})

export const config = {
  matcher: ['/admin/:path*', '/portal/:path*'],
}
