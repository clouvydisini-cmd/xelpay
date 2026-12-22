'use client';

import { useEffect } from 'react';

/** Daftarkan service worker supaya XelPay bisa dipasang sebagai web app di HP. */
export default function ServiceWorkerRegister() {
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // Abaikan bila browser tidak mengizinkan service worker.
    });
  }, []);
  return null;
}
