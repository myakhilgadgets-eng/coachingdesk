import './globals.css';
import Link from 'next/link';
import NavLinks from './nav-links';

export const metadata = { title: 'CoachingDesk', description: 'Coaching institute management' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>
    <aside className="side">
      <Link href="/dashboard" className="logo">▣ Coaching<span>Desk</span></Link>
      <p>WORKSPACE</p>
      <NavLinks />
      <div className="profile">AK　 Admin User<br /><small>Institute owner</small></div>
    </aside>
    <main className="main">{children}</main>
  </body></html>;
}
