'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const items = [
  { href: '/dashboard', label: 'Overview', icon: '▦' },
  { href: '/students', label: 'Students', icon: '♙' },
  { href: '/enquiries', label: 'Enquiries', icon: '＋' },
  { href: '/attendance', label: 'Attendance', icon: '✓' },
  { href: '/fees', label: 'Fees & payments', icon: '₹' },
  { href: '/courses', label: 'Courses', icon: '▤' },
  { href: '/batches', label: 'Batches', icon: '▦' },
  { href: '/team', label: 'Team', icon: '♧' },
  { href: '/settings', label: 'Settings', icon: '⚙' },
];

export default function NavLinks() {
  const pathname = usePathname();
  return <nav className="navLinks" aria-label="Main navigation">
    {items.map((item) => {
      const active = pathname === item.href || (item.href !== '/dashboard' && pathname.startsWith(item.href + '/'));
      return <Link key={item.href} href={item.href} className={active ? 'navLink active' : 'navLink'} aria-current={active ? 'page' : undefined}>
        <span className="navIcon" aria-hidden="true">{item.icon}</span><span>{item.label}</span>
      </Link>;
    })}
  </nav>;
}
