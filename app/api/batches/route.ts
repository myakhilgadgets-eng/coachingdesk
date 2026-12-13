import { NextResponse } from 'next/server';
import { headers } from 'next/headers';
import { auth } from '@/lib/auth';
import { db } from '@/lib/db';

const WEEKDAYS = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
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
function validate(body: any) {
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const courseId = typeof body.course_id === 'string' && body.course_id ? body.course_id : null;
  const days = Array.isArray(body.days_of_week) ? [...new Set(body.days_of_week.filter((d: unknown) => typeof d === 'string' && WEEKDAYS.includes(d as string)))] : [];
  const startDate = body.start_date || null, endDate = body.end_date || null;
  const startTime = body.start_time || null, endTime = body.end_time || null;
  const capacity = body.capacity === '' || body.capacity == null ? null : Number(body.capacity);
  if (!name) return { error: 'Batch name is required' };
  if (startDate && endDate && String(endDate) < String(startDate)) return { error: 'End date cannot be before start date' };
  if (startTime && endTime && String(endTime) <= String(startTime)) return { error: 'End time must be after start time' };
  if (capacity !== null && (!Number.isInteger(capacity) || capacity < 1 || capacity > 10000)) return { error: 'Capacity must be between 1 and 10,000' };
  return { value: { name, courseId, days, startDate, endDate, startTime, endTime, room: typeof body.room === 'string' && body.room.trim() ? body.room.trim().slice(0,80) : null, capacity } };
}

export async function GET() {
  try {
    const ctx = await context();
    if (!ctx) return NextResponse.json({ error: 'Unauthorized or institute missing' }, { status: 401 });
    const result = await db.query(
      `SELECT b.id,b.course_id,b.name,b.start_date,b.end_date,b.days_of_week,b.start_time,b.end_time,b.room,b.capacity,b.status,b.created_at,c.name AS course_name
       FROM batches b LEFT JOIN courses c ON c.id=b.course_id AND c.institute_id=b.institute_id
       WHERE b.institute_id=$1 ORDER BY CASE WHEN b.status='active' THEN 0 ELSE 1 END,b.created_at DESC`,
      [ctx.instituteId],
    );
    return NextResponse.json({ batches: result.rows });
  } catch (error) {
    console.error('GET /api/batches failed', error);
    return NextResponse.json({ error: 'Unable to load batches' }, { status: 500 });
  }
}
export async function POST(request: Request) {
  try {
    const ctx = await context();
    if (!ctx) return NextResponse.json({ error: 'Unauthorized or institute missing' }, { status: 401 });
    if (!['owner','admin'].includes(ctx.role)) return NextResponse.json({ error: 'Only owner or admin can create batches' }, { status: 403 });
    const body = await request.json(), checked = validate(body);
    if ('error' in checked) return NextResponse.json({ error: checked.error }, { status: 400 });
    const v = checked.value;
    const result = await db.query(
      `INSERT INTO batches(institute_id,course_id,name,start_date,end_date,days_of_week,start_time,end_time,room,capacity,status)
       SELECT $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'active'
       WHERE $2::uuid IS NULL OR EXISTS(SELECT 1 FROM courses WHERE id=$2::uuid AND institute_id=$1 AND is_active=true)
       RETURNING id,course_id,name,start_date,end_date,days_of_week,start_time,end_time,room,capacity,status,created_at`,
      [ctx.instituteId,v.courseId,v.name,v.startDate,v.endDate,v.days,v.startTime,v.endTime,v.room,v.capacity],
    );
    if (!result.rowCount) return NextResponse.json({ error: 'Select an active course from your institute' }, { status: 400 });
    return NextResponse.json({ batch: result.rows[0] }, { status: 201 });
  } catch (error) {
    console.error('POST /api/batches failed', error);
    return NextResponse.json({ error: 'Unable to create batch' }, { status: 500 });
  }
}
