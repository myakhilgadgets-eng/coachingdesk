import { NextResponse } from 'next/server';
import { headers } from 'next/headers';
import { auth } from '@/lib/auth';
import { db } from '@/lib/db';

type RouteContext = { params: Promise<{ id: string }> };
async function context() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) return null;
  const result = await db.query(
    'SELECT institute_id, role FROM institute_members WHERE user_id=$1 ORDER BY created_at ASC LIMIT 1',
    [session.user.id],
  );
  if (!result.rows[0]) return null;
  return { instituteId: result.rows[0].institute_id as string, role: result.rows[0].role as string };
}

export async function PATCH(request: Request, { params }: RouteContext) {
  try {
    const ctx = await context();
    if (!ctx) return NextResponse.json({ error: 'Unauthorized or institute missing' }, { status: 401 });
    if (!['owner', 'admin'].includes(ctx.role)) return NextResponse.json({ error: 'Only owner or admin can edit courses' }, { status: 403 });
    const { id } = await params;
    const body = await request.json();
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const fee = Number(body.fee_amount ?? 0);
    const duration = body.duration_months === '' || body.duration_months == null ? null : Number(body.duration_months);
    if (!name) return NextResponse.json({ error: 'Course name is required' }, { status: 400 });
    if (!Number.isFinite(fee) || fee < 0) return NextResponse.json({ error: 'Fee must be zero or greater' }, { status: 400 });
    if (duration !== null && (!Number.isInteger(duration) || duration < 1 || duration > 120)) return NextResponse.json({ error: 'Duration must be between 1 and 120 months' }, { status: 400 });
    const result = await db.query(
      `UPDATE courses SET name=$1,code=$2,description=$3,fee_amount=$4,duration_months=$5
       WHERE id=$6 AND institute_id=$7
       RETURNING id,name,code,description,fee_amount,duration_months,is_active,created_at`,
      [name, typeof body.code === 'string' && body.code.trim() ? body.code.trim().slice(0,30) : null,
       typeof body.description === 'string' && body.description.trim() ? body.description.trim().slice(0,1000) : null, fee, duration, id, ctx.instituteId],
    );
    if (!result.rowCount) return NextResponse.json({ error: 'Course not found' }, { status: 404 });
    return NextResponse.json({ course: result.rows[0] });
  } catch (error) {
    console.error('PATCH /api/courses/[id] failed', error);
    return NextResponse.json({ error: 'Unable to update course' }, { status: 500 });
  }
}

export async function DELETE(_request: Request, { params }: RouteContext) {
  try {
    const ctx = await context();
    if (!ctx) return NextResponse.json({ error: 'Unauthorized or institute missing' }, { status: 401 });
    if (!['owner', 'admin'].includes(ctx.role)) return NextResponse.json({ error: 'Only owner or admin can archive courses' }, { status: 403 });
    const { id } = await params;
    const result = await db.query(
      'UPDATE courses SET is_active=false WHERE id=$1 AND institute_id=$2 AND is_active=true RETURNING id',
      [id, ctx.instituteId],
    );
    if (!result.rowCount) return NextResponse.json({ error: 'Course not found or already archived' }, { status: 404 });
    return NextResponse.json({ success: true, archived: true });
  } catch (error) {
    console.error('DELETE /api/courses/[id] failed', error);
    return NextResponse.json({ error: 'Unable to archive course' }, { status: 500 });
  }
}
