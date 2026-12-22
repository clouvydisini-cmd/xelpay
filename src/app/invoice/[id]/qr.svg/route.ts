import QRCode from 'qrcode';
import { getSubscription } from '@/lib/billing';

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const sub = await getSubscription(id);
  if (!sub) {
    return Response.json({ error: 'Invoice tidak ditemukan.' }, { status: 404 });
  }
  try {
    const svg = await QRCode.toString(sub.qr_string, {
      type: 'svg',
      errorCorrectionLevel: 'M',
      margin: 2,
      width: 512,
    });
    return new Response(svg, {
      headers: {
        'Content-Type': 'image/svg+xml; charset=utf-8',
        'Cache-Control': 'no-store',
      },
    });
  } catch {
    return Response.json({ error: 'Gagal membuat gambar QR.' }, { status: 500 });
  }
}
