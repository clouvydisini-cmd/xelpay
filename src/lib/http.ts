export function ok(data: unknown, status = 200): Response {
  return Response.json(data, { status });
}

export function fail(error: string, status = 400, extra: Record<string, unknown> = {}): Response {
  return Response.json({ error, ...extra }, { status });
}

/** Origin publik untuk membentuk URL checkout/qr. Ikut header proxy bila ada. */
export function originOf(req: Request): string {
  const u = new URL(req.url);
  const host = req.headers.get('x-forwarded-host') || req.headers.get('host');
  const proto = req.headers.get('x-forwarded-proto');
  if (host) return `${proto || u.protocol.replace(':', '')}://${host}`;
  return u.origin;
}

export async function readJson(req: Request): Promise<Record<string, any>> {
  try {
    const body = await req.json();
    return body && typeof body === 'object' && !Array.isArray(body) ? (body as Record<string, any>) : {};
  } catch {
    return {};
  }
}
