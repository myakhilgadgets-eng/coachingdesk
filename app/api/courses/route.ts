import { NextResponse } from 'next/server';
import { headers } from 'next/headers';
import { auth } from '@/lib/auth';
import { db } from '@/lib/db';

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

export async function GET() {
  try {
    const ctx = await context();
    if (!ctx) return NextResponse.json({ error: 'Unauthorized or institute missing' }, { status: 401 });
    const result = await db.query(
      `SELECT id, name, code, description, fee_amount, duration_months, is_active, created_at
       FROM courses WHERE institute_id=$1 ORDER BY is_active DESC, created_at DESC`,
      [ctx.instituteId],
    );
    return NextResponse.json({ courses: result.rows });
  } catch (error) {
    console.error('GET /api/courses failed', error);
    return NextResponse.json({ error: 'Unable to load courses' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const ctx = await context();
    if (!ctx) return NextResponse.json({ error: 'Unauthorized or institute missing' }, { status: 401 });
    if (!['owner', 'admin'].includes(ctx.role)) return NextResponse.json({ error: 'Only owner or admin can create courses' }, { status: 403 });
    const body = await request.json();
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const fee = Number(body.fee_amount ?? 0);
    const duration = body.duration_months === '' || body.duration_months == null ? null : Number(body.duration_months);
    if (!name) return NextResponse.json({ error: 'Course name is required' }, { status: 400 });
    if (!Number.isFinite(fee) || fee < 0) return NextResponse.json({ error: 'Fee must be zero or greater' }, { status: 400 });
    if (duration !== null && (!Number.isInteger(duration) || duration < 1 || duration > 120)) return NextResponse.json({ error: 'Duration must be between 1 and 120 months' }, { status: 400 });
    const result = await db.query(
      `INSERT INTO courses(institute_id,name,code,description,fee_amount,duration_months)
       VALUES($1,$2,$3,$4,$5,$6)
       RETURNING id,name,code,description,fee_amount,duration_months,is_active,created_at`,
      [ctx.instituteId, name, typeof body.code === 'string' && body.code.trim() ? body.code.trim().slice(0,30) : null,
       typeof body.description === 'string' && body.description.trim() ? body.description.trim().slice(0,1000) : null, fee, duration],
    );
    return NextResponse.json({ course: result.rows[0] }, { status: 201 });
  } catch (error) {
    console.error('POST /api/courses failed', error);
    return NextResponse.json({ error: 'Unable to create course' }, { status: 500 });
  }
}
