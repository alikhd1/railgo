import { NextRequest, NextResponse } from 'next/server';
import type { Role } from '@prisma/client';
import { AUTH_COOKIE, verifyToken, type JwtPayload } from './auth';

export interface ApiError {
  data: null;
  error: string;
}

export function jsonError(message: string, status: number) {
  return NextResponse.json<ApiError>({ data: null, error: message }, { status });
}

export function jsonOk<T>(data: T, status = 200) {
  return NextResponse.json({ data, error: null }, { status });
}

export type AuthedHandler = (
  req: NextRequest,
  ctx: { user: JwtPayload; params: Record<string, string> }
) => Promise<NextResponse> | NextResponse;

/**
 * Higher-order function that guards an API route by auth + (optional) role.
 *
 * Usage:
 *   export const GET = withAuth(async (req, { user }) => { ... });
 *   export const PUT = withAuth(handler, ['ADMIN']);
 */
export function withAuth(handler: AuthedHandler, roles?: Role[]) {
  return async (
    req: NextRequest,
    routeCtx?: { params?: Record<string, string> }
  ): Promise<NextResponse> => {
    try {
      const token = req.cookies.get(AUTH_COOKIE)?.value;
      if (!token) return jsonError('Unauthorized', 401);

      const user = await verifyToken(token);
      if (!user) return jsonError('Invalid or expired session', 401);

      if (roles && roles.length > 0 && !roles.includes(user.role)) {
        return jsonError('Forbidden: insufficient permissions', 403);
      }

      return await handler(req, {
        user,
        params: routeCtx?.params ?? {},
      });
    } catch (err) {
      console.error('[API error]', err);
      const message = err instanceof Error ? err.message : 'Internal server error';
      return jsonError(message, 500);
    }
  };
}
