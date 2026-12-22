import { getSessionUser } from '@/lib/auth';
import { ok, fail } from '@/lib/http';
import { APK_LATEST_RELEASE_URL } from '@/lib/release';

export async function GET() {
  const user = await getSessionUser();
  if (!user) return fail('Belum masuk.', 401);

  return ok({ url: APK_LATEST_RELEASE_URL });
}
