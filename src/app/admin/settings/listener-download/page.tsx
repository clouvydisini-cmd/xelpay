'use client';

import Link from 'next/link';
import { APK_LATEST_RELEASE_URL } from '@/lib/release';

export default function AdminListenerDownloadPage() {
  return (
    <div className="stack">
      <div className="subpage-head">
        <Link href="/admin/settings" className="back-link" aria-label="Kembali ke pengaturan">
          ←
        </Link>
        <h1>Download App Listener</h1>
      </div>

      <div className="card">
        <h3>App Listener Android</h3>
        <p className="small muted">
          APK listener diperbarui otomatis lewat GitHub Releases. Tombol ini selalu mengarah ke rilis APK terbaru, dan
          link yang sama tampil di dashboard user pada halaman download.
        </p>
        <a
          className="btn btn-primary"
          href={APK_LATEST_RELEASE_URL}
          target="_blank"
          rel="noreferrer"
          style={{ marginTop: 10 }}
        >
          Download APK Terbaru
        </a>
      </div>
    </div>
  );
}
