import Link from 'next/link';
import Logo from './Logo';
import ThemeToggle from './ThemeToggle';

export default function SiteHeader() {
  return (
    <header className="site-header">
      <div className="container inner">
        <Logo href="/" />
        <div className="header-actions">
          <ThemeToggle />
          <Link href="/login" className="header-link">
            Masuk
          </Link>
          <Link href="/register" className="btn btn-primary btn-sm">
            Daftar
          </Link>
        </div>
      </div>
    </header>
  );
}
