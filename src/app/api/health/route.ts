import { db } from '@/lib/db';

export async function GET() {
  let dbOk = false;
  try {
    await db('SELECT 1');
    dbOk = true;
  } catch {
    dbOk = false;
  }
  return Response.json({
    ok: dbOk,
    service: 'xelpay',
    database: dbOk ? 'ok' : 'error',
    time: new Date().toISOString(),
  });
}
