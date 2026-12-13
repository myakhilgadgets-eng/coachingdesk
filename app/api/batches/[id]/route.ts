import { NextResponse } from 'next/server';
import { headers } from 'next/headers';
import { auth } from '@/lib/auth';
import { db } from '@/lib/db';

type RouteContext = { params: Promise<{ id: string }> };
const WEEKDAYS = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
async function context() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) return null;
  const result = await db.query('SELECT institute_id,role FROM institute_members WHERE user_id=$1 ORDER BY created_at ASC LIMIT 1',[session.user.id]);
  if (!result.rows[0]) return null;
  return { instituteId: result.rows[0].institute_id as string, role: result.rows[0].role as string };
}
function validate(body: any) {
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const courseId = typeof body.course_id === 'string' && body.course_id ? body.course_id : null;
  const days = Array.isArray(body.days_of_week) ? [...new Set(body.days_of_week.filter((d: unknown) => typeof d === 'string' && WEEKDAYS.includes(d as string)))] : [];
  const startDate=body.start_date||null,endDate=body.end_date||null,startTime=body.start_time||null,endTime=body.end_time||null;
  const capacity=body.capacity===''||body.capacity==null?null:Number(body.capacity);
  if(!name)return {error:'Batch name is required'};
  if(startDate&&endDate&&String(endDate)<String(startDate))return {error:'End date cannot be before start date'};
  if(startTime&&endTime&&String(endTime)<=String(startTime))return {error:'End time must be after start time'};
  if(capacity!==null&&(!Number.isInteger(capacity)||capacity<1||capacity>10000))return {error:'Capacity must be between 1 and 10,000'};
  return {value:{name,courseId,days,startDate,endDate,startTime,endTime,room:typeof body.room==='string'&&body.room.trim()?body.room.trim().slice(0,80):null,capacity}};
}
export async function PATCH(request:Request,{params}:RouteContext) {
  try {
    const ctx=await context();
    if(!ctx)return NextResponse.json({error:'Unauthorized or institute missing'},{status:401});
    if(!['owner','admin'].includes(ctx.role))return NextResponse.json({error:'Only owner or admin can edit batches'},{status:403});
    const {id}=await params,body=await request.json(),checked=validate(body);
    if('error'in checked)return NextResponse.json({error:checked.error},{status:400});
    const v=checked.value;
    const result=await db.query(
      `UPDATE batches b SET course_id=$1,name=$2,start_date=$3,end_date=$4,days_of_week=$5,start_time=$6,end_time=$7,room=$8,capacity=$9
       WHERE b.id=$10 AND b.institute_id=$11
       AND ($1::uuid IS NULL OR EXISTS(SELECT 1 FROM courses c WHERE c.id=$1::uuid AND c.institute_id=$11 AND c.is_active=true))
       RETURNING b.id,b.course_id,b.name,b.start_date,b.end_date,b.days_of_week,b.start_time,b.end_time,b.room,b.capacity,b.status,b.created_at`,
      [v.courseId,v.name,v.startDate,v.endDate,v.days,v.startTime,v.endTime,v.room,v.capacity,id,ctx.instituteId],
    );
    if(!result.rowCount)return NextResponse.json({error:'Batch not found or selected course is inactive/invalid'},{status:404});
    return NextResponse.json({batch:result.rows[0]});
  } catch(error) {
    console.error('PATCH /api/batches/[id] failed',error);
    return NextResponse.json({error:'Unable to update batch'},{status:500});
  }
}
export async function DELETE(_request:Request,{params}:RouteContext) {
  try {
    const ctx=await context();
    if(!ctx)return NextResponse.json({error:'Unauthorized or institute missing'},{status:401});
    if(!['owner','admin'].includes(ctx.role))return NextResponse.json({error:'Only owner or admin can archive batches'},{status:403});
    const {id}=await params;
    const result=await db.query(`UPDATE batches SET status='inactive' WHERE id=$1 AND institute_id=$2 AND status='active' RETURNING id`,[id,ctx.instituteId]);
    if(!result.rowCount)return NextResponse.json({error:'Batch not found or already archived'},{status:404});
    return NextResponse.json({success:true,archived:true});
  } catch(error) {
    console.error('DELETE /api/batches/[id] failed',error);
    return NextResponse.json({error:'Unable to archive batch'},{status:500});
  }
}
