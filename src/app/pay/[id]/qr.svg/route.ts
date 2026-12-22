import QRCode from 'qrcode';
import { getPayment } from '@/lib/payments';

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const payment = await getPayment(id);
  if (!payment) {
    return Response.json({ error: 'Pembayaran tidak ditemukan.' }, { status: 404 });
  }
  try {
    const svg = await QRCode.toString(payment.qr_string, {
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
