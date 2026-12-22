'use client';

import { useRef, useState } from 'react';
import jsQR from 'jsqr';

interface Props {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}

/** Textarea payload QRIS + upload gambar QR untuk dibaca otomatis di browser. */
export default function QrisField({ value, onChange, placeholder }: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [fileMsg, setFileMsg] = useState<string | null>(null);

  async function handleFile(file: File | null) {
    setFileMsg(null);
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setFileMsg('File harus berupa gambar (PNG/JPG).');
      return;
    }
    try {
      const bitmap = await createImageBitmap(file);
      const maxSide = 1200;
      const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
      const w = Math.max(1, Math.round(bitmap.width * scale));
      const h = Math.max(1, Math.round(bitmap.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) throw new Error('Canvas tidak tersedia.');
      ctx.drawImage(bitmap, 0, 0, w, h);
      const imageData = ctx.getImageData(0, 0, w, h);
      const result = jsQR(imageData.data, w, h, { inversionAttempts: 'attemptBoth' });
      bitmap.close?.();
      if (result && result.data) {
        onChange(result.data.trim());
        setFileMsg('QR berhasil dibaca. Periksa lagi lalu simpan.');
      } else {
        setFileMsg('QR tidak terbaca dari gambar. Coba gunakan gambar yang lebih jelas atau tempel teks payload.');
      }
    } catch {
      setFileMsg('Gagal membaca gambar. Coba gambar lain.');
    }
  }

  return (
    <div>
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder || 'Tempel teks payload QRIS statis di sini...'}
        rows={5}
        spellCheck={false}
      />
      <div className="input-row" style={{ marginTop: 10 }}>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          style={{ display: 'none' }}
          onChange={(e) => {
            handleFile(e.target.files?.[0] ?? null);
            e.target.value = '';
          }}
        />
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => fileRef.current?.click()}>
          📷 Baca QR dari gambar
        </button>
        {fileMsg && <span className="small muted">{fileMsg}</span>}
      </div>
    </div>
  );
}
