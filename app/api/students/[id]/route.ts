import { NextResponse } from 'next/server';
import { headers } from 'next/headers';
import { auth } from '@/lib/auth';
import { db } from '@/lib/db';

async function contextForUser() {
  const session = await auth.api.getSession({headers:await headers()});
  if (!session?.user) return null;
  const result = await db.query(
    'SELECT institute_id,role FROM institute_members WHERE user_id=$1 ORDER BY created_at ASC LIMIT 1',
    [session.user.id],
  );
  if (!result.rows[0]) return null;
  return {instituteId:result.rows[0].institute_id as string,role:result.rows[0].role as string};
}
type RouteContext = {params:Promise<{id:string}>};

export async function PATCH(request:Request,{params}:RouteContext) {
  try {
    const context=await contextForUser();
    if (!context) return NextResponse.json({error:'Unauthorized or institute missing'},{status:401});
    if (!['owner','admin','receptionist'].includes(context.role)) return NextResponse.json({error:'You do not have permission to edit students'},{status:403});
    const {id}=await params; const body=await request.json();
    const name=typeof body.student_name==='string'?body.student_name.trim():'';
    if (!name) return NextResponse.json({error:'Student name is required'},{status:400});
    const result=await db.query(
      `UPDATE students SET student_name=$1,phone=$2,email=$3,guardian_name=$4,guardian_phone=$5,status=$6
       WHERE id=$7 AND institute_id=$8
       RETURNING id,student_name,phone,email,guardian_name,guardian_phone,status`,
      [name,body.phone||null,body.email||null,body.guardian_name||null,body.guardian_phone||null,['active','inactive','completed'].includes(body.status)?body.status:'active',id,context.instituteId],
    );
    if (!result.rowCount) return NextResponse.json({error:'Student not found'},{status:404});
    return NextResponse.json({student:result.rows[0]});
  } catch(error) {
    console.error('PATCH /api/students/[id] failed',error);
    return NextResponse.json({error:'Unable to update student'},{status:500});
  }
}

export async function DELETE(_request:Request,{params}:RouteContext) {
  try {
    const context=await contextForUser();
    if (!context) return NextResponse.json({error:'Unauthorized or institute missing'},{status:401});
    if (!['owner','admin'].includes(context.role)) return NextResponse.json({error:'Only an owner or admin can archive students'},{status:403});
    const {id}=await params;
    const result=await db.query(
      `UPDATE students SET status='inactive' WHERE id=$1 AND institute_id=$2 AND status<>'inactive' RETURNING id`,
      [id,context.instituteId],
    );
    if (!result.rowCount) return NextResponse.json({error:'Student not found or already archived'},{status:404});
    return NextResponse.json({success:true,archived:true});
  } catch(error) {
    console.error('DELETE /api/students/[id] failed',error);
    return NextResponse.json({error:'Unable to archive student'},{status:500});
  }
}
