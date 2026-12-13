import { NextResponse } from 'next/server';
import { headers } from 'next/headers';
import { auth } from '@/lib/auth';
import { db } from '@/lib/db';

async function instituteForUser() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) return { error:'Unauthorized', status:401 as const };
  const result = await db.query('SELECT institute_id, role FROM institute_members WHERE user_id=$1 ORDER BY created_at ASC LIMIT 1',[session.user.id]);
  if (!result.rows[0]) return { error:'Institute not found for this account', status:403 as const };
  return { instituteId:result.rows[0].institute_id as string, role:result.rows[0].role as string, userId:session.user.id };
}

export async function GET() {
  try {
    const context=await instituteForUser();
    if('error'in context)return NextResponse.json({error:context.error},{status:context.status});
    const studentFilter=context.role==='student'?' AND s.user_id=$2':'';
    if(context.role==='student'){
      const own=await db.query(`SELECT s.id,s.student_name,s.phone,s.email,s.guardian_name,s.guardian_phone,s.admission_date,s.status,s.batch_id,b.name AS batch_name,c.name AS course_name
        FROM students s LEFT JOIN batches b ON b.id=s.batch_id AND b.institute_id=s.institute_id
        LEFT JOIN courses c ON c.id=b.course_id AND c.institute_id=s.institute_id
        WHERE s.institute_id=$1 AND s.user_id=$2 ORDER BY s.created_at DESC`,[context.instituteId,context.userId]);
      return NextResponse.json({students:own.rows});
    }
    if(!['owner','admin','receptionist','teacher'].includes(context.role))return NextResponse.json({error:'You do not have permission to view students'},{status:403});
    const result=await db.query(`SELECT s.id,s.student_name,s.phone,s.email,s.guardian_name,s.guardian_phone,s.admission_date,s.status,s.batch_id,b.name AS batch_name,c.name AS course_name
      FROM students s LEFT JOIN batches b ON b.id=s.batch_id AND b.institute_id=s.institute_id
      LEFT JOIN courses c ON c.id=b.course_id AND c.institute_id=s.institute_id
      WHERE s.institute_id=$1 ORDER BY s.created_at DESC`,[context.instituteId]);
    return NextResponse.json({students:result.rows});
  }catch(error){console.error('GET /api/students failed',error);return NextResponse.json({error:'Unable to load students'},{status:500});}
}

export async function POST(request:Request) {
  const client=await db.connect();
  try {
    const context=await instituteForUser();
    if('error'in context)return NextResponse.json({error:context.error},{status:context.status});
    if(!['owner','admin','receptionist'].includes(context.role))return NextResponse.json({error:'You do not have permission to add students'},{status:403});
    const body=await request.json(),name=typeof body.student_name==='string'?body.student_name.trim():'';
    if(!name)return NextResponse.json({error:'Student name is required'},{status:400});
    const batchId=body.batch_id||null;
    await client.query('BEGIN');
    if(batchId){
      const valid=await client.query("SELECT id FROM batches WHERE id=$1 AND institute_id=$2 AND status='active'",[batchId,context.instituteId]);
      if(!valid.rowCount){await client.query('ROLLBACK');return NextResponse.json({error:'Select an active batch from this institute'},{status:400});}
    }
    const inserted=await client.query(`INSERT INTO students(institute_id,student_name,phone,email,guardian_name,guardian_phone,batch_id,status)
      VALUES($1,$2,$3,$4,$5,$6,$7,'active')
      RETURNING id,student_name,phone,email,guardian_name,guardian_phone,admission_date,status,batch_id`,
      [context.instituteId,name,body.phone||null,body.email||null,body.guardian_name||null,body.guardian_phone||null,batchId]);
    if(batchId)await client.query("INSERT INTO student_batch_enrollments(institute_id,student_id,batch_id,status) VALUES($1,$2,$3,'active')",[context.instituteId,inserted.rows[0].id,batchId]);
    await client.query('COMMIT');
    return NextResponse.json({student:inserted.rows[0]},{status:201});
  }catch(error){await client.query('ROLLBACK').catch(()=>{});console.error('POST /api/students failed',error);return NextResponse.json({error:'Unable to create student'},{status:500});}
  finally{client.release();}
}
