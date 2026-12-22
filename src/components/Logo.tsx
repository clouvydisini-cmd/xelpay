import Link from 'next/link';

export default function Logo({ href = '/' }: { href?: string }) {
  return (
    <Link href={href} className="brand">
      <span className="brand-mark">X</span>
      <span>
        Xel<span className="brand-accent">Pay</span>
      </span>
    </Link>
  );
}
