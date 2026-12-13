import { NextResponse } from 'next/server';
import { headers } from 'next/headers';
import { auth } from '@/lib/auth';
import { db } from '@/lib/db';

async function getContext() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) return null;
  const result = await db.query(
    'SELECT institute_id, role FROM institute_members WHERE user_id=$1 ORDER BY created_at ASC LIMIT 1',
    [session.user.id],
  );
  if (!result.rows[0]) return null;
  return { instituteId: result.rows[0].institute_id as string, role: result.rows[0].role as string, userId: session.user.id };
}
function validDate(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));
}

export async function GET(request: Request) {
  try {
    const ctx = await getContext();
    if (!ctx) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if (!['owner','admin','receptionist','teacher','student'].includes(ctx.role)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    const url = new URL(request.url);
    const date = url.searchParams.get('date') || new Date().toISOString().slice(0,10);
    const batchId = url.searchParams.get('batch_id');
    if (!validDate(date)) return NextResponse.json({ error: 'Invalid attendance date' }, { status: 400 });
    if (ctx.role === 'student') {
      const result = await db.query(
        `SELECT a.id,a.student_id,a.batch_id,a.attendance_date,a.status,s.student_name,b.name AS batch_name
         FROM attendance a JOIN students s ON s.id=a.student_id
         LEFT JOIN batches b ON b.id=a.batch_id
         WHERE a.institute_id=$1 AND s.user_id=$2 AND a.attendance_date=$3 ORDER BY s.student_name`,
        [ctx.instituteId,ctx.userId,date],
      );
      return NextResponse.json({ attendance: result.rows });
    }
    if (batchId) {
      const batch = await db.query("SELECT id FROM batches WHERE id=$1 AND institute_id=$2 AND status='active'",[batchId,ctx.instituteId]);
      if (!batch.rowCount) return NextResponse.json({ error: 'Batch not found' }, { status: 404 });
    }
    const params: unknown[] = [ctx.instituteId,date];
    let batchFilter = '';
    if (batchId) { params.push(batchId); batchFilter = ' AND (s.batch_id=$3 OR EXISTS(SELECT 1 FROM student_batch_enrollments e WHERE e.student_id=s.id AND e.batch_id=$3 AND e.status=\'active\'))'; }
    const result = await db.query(
      `SELECT s.id AS student_id,s.student_name,s.batch_id,a.id AS attendance_id,a.status,a.batch_id AS marked_batch_id
       FROM students s LEFT JOIN attendance a ON a.student_id=s.id AND a.attendance_date=$2 AND a.institute_id=s.institute_id
       WHERE s.institute_id=$1 AND s.status='active'${batchFilter}
       ORDER BY s.student_name`,
      params,
    );
    return NextResponse.json({ attendance: result.rows });
  } catch (error) {
    console.error('GET /api/attendance failed',error);
    return NextResponse.json({ error: 'Unable to load attendance' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const client = await db.connect();
  try {
    const ctx = await getContext();
    if (!ctx) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if (!['owner','admin','receptionist'].includes(ctx.role)) return NextResponse.json({ error: 'Only owner, admin or receptionist can mark attendance until teacher-batch permissions are configured' }, { status: 403 });
    const body = await request.json();
    const date = body.date;
    const batchId = typeof body.batch_id === 'string' ? body.batch_id : '';
    const entries = Array.isArray(body.entries) ? body.entries : [];
    if (!validDate(date)) return NextResponse.json({ error: 'Invalid attendance date' }, { status: 400 });
    if (!batchId) return NextResponse.json({ error: 'Select a batch' }, { status: 400 });
    if (!entries.length || entries.length > 500) return NextResponse.json({ error: 'Select at least one student (maximum 500)' }, { status: 400 });
    const allowed = new Set(['present','absent','late','leave']);
    if (entries.some((e: any) => !e || typeof e.student_id !== 'string' || !allowed.has(e.status))) return NextResponse.json({ error: 'Invalid student attendance entry' }, { status: 400 });
    const uniqueIds = [...new Set(entries.map((e: any) => e.student_id))];
    if (uniqueIds.length !== entries.length) return NextResponse.json({ error: 'Duplicate student entries are not allowed' }, { status: 400 });
    await client.query('BEGIN');
    const batch = await client.query("SELECT id FROM batches WHERE id=$1 AND institute_id=$2 AND status='active' FOR SHARE",[batchId,ctx.instituteId]);
    if (!batch.rowCount) { await client.query('ROLLBACK'); return NextResponse.json({ error: 'Active batch not found' }, { status: 404 }); }
    const validStudents = await client.query(
      `SELECT s.id FROM students s WHERE s.institute_id=$1 AND s.status='active' AND s.id=ANY($2::uuid[])
       AND (s.batch_id=$3 OR EXISTS(SELECT 1 FROM student_batch_enrollments e WHERE e.student_id=s.id AND e.institute_id=$1 AND e.batch_id=$3 AND e.status='active')) FOR UPDATE`,
      [ctx.instituteId,uniqueIds,batchId],
    );
    if (validStudents.rowCount !== uniqueIds.length) { await client.query('ROLLBACK'); return NextResponse.json({ error: 'One or more students are not active in this batch' }, { status: 400 }); }
    for (const entry of entries) {
      await client.query(
        `INSERT INTO attendance(institute_id,student_id,batch_id,attendance_date,status,marked_by)
         VALUES($1,$2,$3,$4,$5,$6)
         ON CONFLICT(student_id,attendance_date) DO UPDATE SET batch_id=EXCLUDED.batch_id,status=EXCLUDED.status,marked_by=EXCLUDED.marked_by
         WHERE attendance.institute_id=EXCLUDED.institute_id`,
        [ctx.instituteId,entry.student_id,batchId,date,entry.status,ctx.userId],
      );
    }
    await client.query('COMMIT');
    return NextResponse.json({ saved: entries.length });
  } catch (error) {
    await client.query('ROLLBACK').catch(()=>{});
    console.error('POST /api/attendance failed',error);
    return NextResponse.json({ error: 'Unable to save attendance' }, { status: 500 });
  } finally { client.release(); }
}
