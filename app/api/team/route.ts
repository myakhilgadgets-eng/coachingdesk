import { NextResponse } from 'next/server';
import { headers } from 'next/headers';
import { auth } from '@/lib/auth';
import { db } from '@/lib/db';

async function context() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) return { error: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) } as const;
  const result = await db.query(
    'SELECT institute_id, role FROM institute_members WHERE user_id=$1 ORDER BY created_at ASC LIMIT 1',
    [session.user.id],
  );
  if (!result.rows[0]) return { error: NextResponse.json({ error: 'Institute membership not found' }, { status: 403 }) } as const;
  return { user: session.user, instituteId: result.rows[0].institute_id as string, role: result.rows[0].role as string } as const;
}

export async function GET() {
  const ctx = await context();
  if ('error' in ctx) return ctx.error;
  const result = await db.query(
    `SELECT m.user_id, u.name, u.email, m.role, m.created_at
     FROM institute_members m JOIN "user" u ON u.id=m.user_id
     WHERE m.institute_id=$1 ORDER BY CASE m.role WHEN 'owner' THEN 0 WHEN 'admin' THEN 1 ELSE 2 END, m.created_at ASC`,
    [ctx.instituteId],
  );
  return NextResponse.json({ members: result.rows, currentUserId: ctx.user.id, currentRole: ctx.role });
}

export async function PATCH(request: Request) {
  const ctx = await context();
  if ('error' in ctx) return ctx.error;
  if (!['owner','admin'].includes(ctx.role)) return NextResponse.json({ error: 'Only owners and admins can manage team roles' }, { status: 403 });
  const body = await request.json();
  const userId = typeof body.user_id === 'string' ? body.user_id : '';
  const role = typeof body.role === 'string' ? body.role : '';
  if (!userId || !['admin','receptionist','teacher','student'].includes(role)) return NextResponse.json({ error: 'Invalid member or role' }, { status: 400 });
  if (userId === ctx.user.id) return NextResponse.json({ error: 'You cannot change your own role' }, { status: 400 });
  if (ctx.role !== 'owner' && role === 'admin') return NextResponse.json({ error: 'Only the owner can assign admin access' }, { status: 403 });
  const updated = await db.query(
    `UPDATE institute_members SET role=$1 WHERE institute_id=$2 AND user_id=$3 AND role <> 'owner' RETURNING user_id`,
    [role,ctx.instituteId,userId],
  );
  if (!updated.rowCount) return NextResponse.json({ error: 'Member not found or owner role is protected' }, { status: 404 });
  return NextResponse.json({ success: true });
}

export async function DELETE(request: Request) {
  const ctx = await context();
  if ('error' in ctx) return ctx.error;
  if (ctx.role !== 'owner') return NextResponse.json({ error: 'Only the owner can remove team members' }, { status: 403 });
  const body = await request.json();
  const userId = typeof body.user_id === 'string' ? body.user_id : '';
  if (!userId || userId === ctx.user.id) return NextResponse.json({ error: 'Invalid member' }, { status: 400 });
  const removed = await db.query(
    `DELETE FROM institute_members WHERE institute_id=$1 AND user_id=$2 AND role <> 'owner' RETURNING user_id`,
    [ctx.instituteId,userId],
  );
  if (!removed.rowCount) return NextResponse.json({ error: 'Member not found or owner cannot be removed' }, { status: 404 });
  return NextResponse.json({ success: true });
}
