import type { ReactNode } from 'react';

export type NavIconName = 'home' | 'list' | 'card' | 'sliders' | 'users' | 'receipt';

const PATHS: Record<NavIconName, ReactNode> = {
  home: <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />,
  list: <path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01" />,
  card: (
    <>
      <rect x="2.5" y="5" width="19" height="14" rx="2.5" />
      <path d="M2.5 10h19" />
    </>
  ),
  sliders: (
    <>
      <path d="M4 6h9M19 6h1M4 12h2M11 12h9M4 18h9M19 18h1" />
      <circle cx="16" cy="6" r="2" />
      <circle cx="8" cy="12" r="2" />
      <circle cx="16" cy="18" r="2" />
    </>
  ),
  users: (
    <>
      <circle cx="9" cy="8" r="3.2" />
      <path d="M2.8 20a6.2 6.2 0 0 1 12.4 0M16 11a3 3 0 1 0 0-6M17.5 20a5.5 5.5 0 0 0-2-4.2" />
    </>
  ),
  receipt: (
    <>
      <path d="M6 3h12v18l-2-1.2L14 21l-2-1.2L10 21l-2-1.2L6 21z" />
      <path d="M9 8h6M9 12h6M9 16h4" />
    </>
  ),
};

export function Icon({ name }: { name: NavIconName }) {
  return (
    <svg
      className="nav-icon"
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {PATHS[name]}
    </svg>
  );
}
