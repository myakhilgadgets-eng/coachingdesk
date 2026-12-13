import Link from 'next/link';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { auth } from '@/lib/auth';
import { db } from '@/lib/db';
import NavLinks from '../nav-links';
import LogoutButton from './logout-button';

export const dynamic = 'force-dynamic';

export default async function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) redirect('/login');

  const membership = await db.query(
    'SELECT i.name AS institute_name, m.role FROM institute_members m JOIN institutes i ON i.id=m.institute_id WHERE m.user_id=$1 ORDER BY m.created_at ASC LIMIT 1',
    [session.user.id],
  );
  if (!membership.rows[0]) redirect('/onboarding');

  const role = membership.rows[0].role as string;
  const platformAdmin = await db.query('SELECT 1 FROM platform_admins WHERE user_id=$1',[session.user.id]);
  return <><aside className="side">
    <Link href="/dashboard" className="logo">▣ Coaching<span>Desk</span></Link>
    <p>WORKSPACE</p><NavLinks />{platformAdmin.rowCount ? <Link className="navLink" href="/super-admin">♜ Super Admin</Link> : null}
    <div className="profile">{session.user.name}<br/><small>{membership.rows[0].institute_name} · {role}</small><LogoutButton /></div>
  </aside><main className="main">{children}</main></>;
}
