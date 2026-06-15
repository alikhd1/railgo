import { NextRequest } from 'next/server';
import { withAuth, jsonOk } from '@/lib/middleware';

export const GET = withAuth(async (_req: NextRequest, { user }) => {
  return jsonOk({
    id: user.sub,
    name: user.name,
    email: user.email,
    role: user.role,
  });
});
