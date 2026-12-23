'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import SiteHeader from '@/components/SiteHeader';
import Logo from '@/components/Logo';
import { rupiah } from '@/lib/format';
import { APK_LATEST_RELEASE_URL } from '@/lib/release';

interface Plan {
  code: string;
  name: string;
  price: number;
  quota: number;
  duration_days: number;
  description: string | null;
}

export default function HomePage() {
  const [plans, setPlans] = useState<Plan[]>([]);

  useEffect(() => {
    fetch('/api/public/plans')
      .then((r) => r.json())
      .then((d) => setPlans(Array.isArray(d.plans) ? d.plans : []))
      .catch(() => {});
  }, []);

  return (
    <>
      <SiteHeader />

      <section className="hero">
        <div className="container">
          <span className="eyebrow">Payment Gateway QRIS</span>
          <h1>
            QRIS GoPay statis, <span style={{ color: 'var(--sky)' }}>jadi dinamis.</span>
          </h1>
          <p className="lead">
            XelPay membuat QRIS bernominal otomatis dari QRIS GoPay Merchant Anda. Pembayaran masuk terkonfirmasi
            sendiri, lalu webhook dikirim ke toko atau aplikasi Anda.
          </p>
          <div className="hero-cta">
            <Link href="/register" className="btn btn-primary btn-lg">
              Mulai Sekarang
            </Link>
            <Link href="/docs" className="btn btn-ghost btn-lg">
              Dokumentasi
            </Link>
            <a href={APK_LATEST_RELEASE_URL} target="_blank" rel="noreferrer" className="btn btn-ghost btn-lg">
              Download APK Terbaru
            </a>
          </div>
          <p className="hero-note">Mulai Rp 3.000/bulan · Dana langsung masuk ke GoPay Anda.</p>
        </div>
      </section>

      <section className="section section-soft" id="fitur">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">Fitur</span>
            <h2>Yang Anda butuhkan</h2>
          </div>
          <div className="stack-sm">
            <div className="card-flat">
              <h3>QRIS dinamis per transaksi</h3>
              <p className="small muted mb-0">
                Nominal terkunci di QR, termasuk markup dan kode unik. Pembeli tinggal scan.
              </p>
            </div>
            <div className="card-flat">
              <h3>Konfirmasi otomatis</h3>
              <p className="small muted mb-0">
                Aplikasi XelPay untuk Android membaca notifikasi GoPay Merchant, lalu menandai transaksi lunas.
              </p>
            </div>
            <div className="card-flat">
              <h3>API &amp; webhook</h3>
              <p className="small muted mb-0">
                Buat dan cek transaksi dari script mana pun dengan API key <code>xel_...</code>. Webhook dikirim
                bertanda tangan.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="section" id="harga">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">Harga</span>
            <h2>Paket bulanan</h2>
            <p>Semua fitur tersedia. Bedanya hanya batas jumlah transaksi.</p>
          </div>
          <div className="pricing-grid">
            {plans.length === 0 && <div className="muted small center">Memuat paket...</div>}
            {plans.map((p) => (
              <div key={p.code} className={`price-card ${p.code === 'vip' ? 'featured' : ''}`}>
                {p.code === 'vip' && <span className="tag">Paling Banyak</span>}
                <h3 className="mb-0">{p.name}</h3>
                <div className="price">
                  {rupiah(p.price)} <span>/ bulan</span>
                </div>
                <ul>
                  <li>{p.quota.toLocaleString('id-ID')} transaksi</li>
                  <li>{p.duration_days} hari</li>
                  <li>API, checkout, webhook, listener</li>
                </ul>
                <Link href="/register" className={`btn btn-block ${p.code === 'vip' ? 'btn-primary' : 'btn-ghost'}`}>
                  Pilih {p.name}
                </Link>
              </div>
            ))}
          </div>
          <p className="small muted center" style={{ marginTop: 16 }}>
            Bayar langganan ke QRIS admin. Akun aktif otomatis lewat listener admin atau konfirmasi admin.
          </p>
        </div>
      </section>

      <section className="section section-soft" id="cara-kerja">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">Cara Kerja</span>
            <h2>Tiga langkah singkat</h2>
          </div>
          <div className="steps">
            <div className="step">
              <div className="num">1</div>
              <h3>Daftar &amp; pilih paket</h3>
              <p className="small muted mb-0">Bayar invoice langganan, lalu akun Anda aktif.</p>
            </div>
            <div className="step">
              <div className="num">2</div>
              <h3>Simpan QRIS &amp; pasang aplikasi XelPay</h3>
              <p className="small muted mb-0">Tempel QRIS GoPay Merchant, lalu login aplikasi XelPay di HP Anda.</p>
            </div>
            <div className="step">
              <div className="num">3</div>
              <h3>Terima pembayaran</h3>
              <p className="small muted mb-0">Buat transaksi lewat dashboard atau API. Status lunas otomatis.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="card center">
            <h2>Siap mulai?</h2>
            <p className="small muted">Lihat cara integrasi API di halaman dokumentasi.</p>
            <div className="hero-cta" style={{ justifyContent: 'center', marginBottom: 0 }}>
              <Link href="/register" className="btn btn-primary">
                Daftar Gratis
              </Link>
              <Link href="/docs" className="btn btn-ghost">
                Baca Dokumentasi
              </Link>
            </div>
          </div>
        </div>
      </section>

      <footer className="site-footer">
        <div className="container inner">
          <Logo href="/" />
          <span>© {new Date().getFullYear()} XelPay</span>
          <span className="actions">
            <Link href="/docs">Docs</Link>
            <Link href="/login">Masuk</Link>
            <Link href="/register">Daftar</Link>
          </span>
        </div>
      </footer>
    </>
  );
}
