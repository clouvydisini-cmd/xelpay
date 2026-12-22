import { fail, readJson } from '@/lib/http';
import { handleListenerNotification } from '@/lib/listener';
import { getListenerUser } from '@/lib/auth';

export async function POST(req: Request) {
  const user = await getListenerUser(req);
  if (!user) {
    return fail('Token listener tidak valid. Kirim lewat header Authorization: Bearer XEL:...', 401);
  }

  const body = await readJson(req);
  const result = await handleListenerNotification(user, body);
  return Response.json(result.body, { status: result.status });
}
