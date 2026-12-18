import { clerkMiddleware } from '@clerk/nextjs/server'
import { NextRequest } from 'next/server'

const isPublicRoute = (request: NextRequest): boolean => {
  const { pathname } = request.nextUrl
  return ['/sign-in', '/sign-up', '/api/health'].some(
    (route) => pathname === route || pathname.startsWith(`${route}/`),
  )
}

export default clerkMiddleware(async (auth, request) => {
  if (request instanceof NextRequest && !isPublicRoute(request)) {
    await auth.protect()
  }
})

export const config = {
  matcher: [
    // Skip Next.js internals and all static files, unless found in search params
    '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
    // Always run for Clerk's auto-proxy path
    '/__clerk/:path*',
    // Always run for API routes
    '/(api|trpc)(.*)',
  ],
}