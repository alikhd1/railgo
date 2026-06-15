import { buildClearCookie } from '@/lib/auth';
import { jsonOk } from '@/lib/middleware';

export async function POST() {
  const res = jsonOk({ success: true });
  res.cookies.set(buildClearCookie());
  return res;
}
