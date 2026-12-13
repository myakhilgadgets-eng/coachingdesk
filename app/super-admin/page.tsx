import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { auth } from '@/lib/auth';
import { db } from '@/lib/db';

export const dynamic = 'force-dynamic';

export default async function SuperAdminPage() {
  const session = await auth.api.getSession({headers:await headers()});
  if (!session?.user) redirect('/login');
  const allowed = await db.query('SELECT 1 FROM platform_admins WHERE user_id=$1',[session.user.id]);
  if (!allowed.rowCount) redirect('/dashboard');

  const result = await db.query(
    `SELECT i.id,i.name,i.slug,i.created_at,
      COUNT(DISTINCT m.user_id)::int AS team_members,
      COUNT(DISTINCT s.id)::int AS students
     FROM institutes i
     LEFT JOIN institute_members m ON m.institute_id=i.id
     LEFT JOIN students s ON s.institute_id=i.id
     GROUP BY i.id ORDER BY i.created_at DESC`,
  );
  return <main className="content" style={{margin:'40px auto',maxWidth:1200}}>
    <div className="eyebrow">PLATFORM CONTROL</div><h1>Super Admin</h1>
    <p className="sub">Global CoachingDesk institute overview. This area is restricted to platform administrators.</p>
    <div className="grid" style={{marginTop:24}}>
      <div className="card"><div className="muted">Institutes</div><div className="value">{result.rows.length}</div></div>
      <div className="card"><div className="muted">Team accounts</div><div className="value">{result.rows.reduce((n,r)=>n+Number(r.team_members),0)}</div></div>
      <div className="card"><div className="muted">Students</div><div className="value">{result.rows.reduce((n,r)=>n+Number(r.students),0)}</div></div>
    </div>
    <section className="panel" style={{marginTop:24}}><h2>All institutes</h2>
      <div className="tableWrap"><table><thead><tr><th>INSTITUTE</th><th>SLUG</th><th>TEAM</th><th>STUDENTS</th><th>CREATED</th></tr></thead>
      <tbody>{result.rows.map((r)=><tr key={r.id}><td><b>{r.name}</b></td><td>{r.slug}</td><td>{r.team_members}</td><td>{r.students}</td><td>{new Date(r.created_at).toLocaleDateString('en-IN')}</td></tr>)}</tbody></table></div>
    </section>
  </main>;
}
