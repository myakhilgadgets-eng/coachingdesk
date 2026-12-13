import { NextResponse } from 'next/server';
import { headers } from 'next/headers';
import { randomUUID } from 'node:crypto';
import { auth } from '@/lib/auth';
import { db } from '@/lib/db';

export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) return NextResponse.json({ error:'Unauthorized' }, { status:401 });
  const body = await request.json();
  const name = typeof body.institute_name === 'string' ? body.institute_name.trim() : '';
  if (!name) return NextResponse.json({ error:'Institute name is required' }, { status:400 });
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,36) + '-' + randomUUID().slice(0,8);
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const existing = await client.query(
      'SELECT institute_id, role FROM institute_members WHERE user_id=$1 ORDER BY created_at ASC LIMIT 1 FOR UPDATE',
      [session.user.id],
    );
    if (existing.rows[0]) {
      if (existing.rows[0].role !== 'owner') {
        await client.query('ROLLBACK');
        return NextResponse.json({ error:'Only the institute owner can change institute setup' }, { status:403 });
      }
      await client.query('UPDATE institutes SET name=$1, slug=$2 WHERE id=$3',[name,slug,existing.rows[0].institute_id]);
    } else {
      const institute = await client.query(
        'INSERT INTO institutes(name,slug,owner_user_id) VALUES($1,$2,$3) RETURNING id',
        [name,slug,session.user.id],
      );
      await client.query(
        'INSERT INTO institute_members(institute_id,user_id,role) VALUES($1,$2,$3)',
        [institute.rows[0].id,session.user.id,'owner'],
      );
    }
    await client.query('COMMIT');
    return NextResponse.json({ success:true },{status:200});
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Institute onboarding failed',error);
    return NextResponse.json({error:'Institute setup failed'},{status:500});
  } finally { client.release(); }
}
