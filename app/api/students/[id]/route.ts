import { NextResponse } from 'next/server';
import { headers } from 'next/headers';
import { auth } from '@/lib/auth';
import { db } from '@/lib/db';

async function contextForUser() {
 const session=await auth.api.getSession({headers:await headers()});
 if(!session?.user)return null;
 const result=await db.query('SELECT institute_id,role FROM institute_members WHERE user_id=$1 ORDER BY created_at ASC LIMIT 1',[session.user.id]);
 if(!result.rows[0])return null;
 return {instituteId:result.rows[0].institute_id as string,role:result.rows[0].role as string};
}
type RouteContext={params:Promise<{id:string}>};

export async function PATCH(request:Request,{params}:RouteContext) {
 const client=await db.connect();
 try {
  const context=await contextForUser();
  if(!context)return NextResponse.json({error:'Unauthorized or institute missing'},{status:401});
  if(!['owner','admin','receptionist'].includes(context.role))return NextResponse.json({error:'You do not have permission to edit students'},{status:403});
  const {id}=await params,body=await request.json();
  const name=typeof body.student_name==='string'?body.student_name.trim():'';
  if(!name)return NextResponse.json({error:'Student name is required'},{status:400});
  const status=['active','inactive','completed'].includes(body.status)?body.status:'active';
  const batchProvided=Object.prototype.hasOwnProperty.call(body,'batch_id');
  const batchId=body.batch_id||null;
  await client.query('BEGIN');
  const current=await client.query('SELECT id,batch_id FROM students WHERE id=$1 AND institute_id=$2 FOR UPDATE',[id,context.instituteId]);
  if(!current.rowCount){await client.query('ROLLBACK');return NextResponse.json({error:'Student not found'},{status:404});}
  const oldBatch=current.rows[0].batch_id as string|null;
  if(batchProvided&&batchId){
   const valid=await client.query("SELECT id FROM batches WHERE id=$1 AND institute_id=$2 AND status='active'",[batchId,context.instituteId]);
   if(!valid.rowCount){await client.query('ROLLBACK');return NextResponse.json({error:'Select an active batch from this institute'},{status:400});}
  }
  if(batchProvided&&oldBatch!==batchId){
   await client.query("UPDATE student_batch_enrollments SET status='transferred',left_on=CURRENT_DATE WHERE student_id=$1 AND institute_id=$2 AND status='active'",[id,context.instituteId]);
   if(batchId)await client.query("INSERT INTO student_batch_enrollments(institute_id,student_id,batch_id,status) VALUES($1,$2,$3,'active')",[context.instituteId,id,batchId]);
  }
  const updated=await client.query(
   `UPDATE students SET student_name=$1,phone=$2,email=$3,guardian_name=$4,guardian_phone=$5,status=$6,
    batch_id=CASE WHEN $7 THEN $8::uuid ELSE batch_id END
    WHERE id=$9 AND institute_id=$10
    RETURNING id,student_name,phone,email,guardian_name,guardian_phone,status,batch_id`,
   [name,body.phone||null,body.email||null,body.guardian_name||null,body.guardian_phone||null,status,batchProvided,batchId,id,context.instituteId]);
  await client.query('COMMIT');
  return NextResponse.json({student:updated.rows[0]});
 }catch(error){await client.query('ROLLBACK').catch(()=>{});console.error('PATCH /api/students/[id] failed',error);return NextResponse.json({error:'Unable to update student'},{status:500});}
 finally{client.release();}
}

export async function DELETE(_request:Request,{params}:RouteContext) {
 try {
  const context=await contextForUser();
  if(!context)return NextResponse.json({error:'Unauthorized or institute missing'},{status:401});
  if(!['owner','admin'].includes(context.role))return NextResponse.json({error:'Only an owner or admin can archive students'},{status:403});
  const {id}=await params;
  const result=await db.query("UPDATE students SET status='inactive' WHERE id=$1 AND institute_id=$2 AND status<>'inactive' RETURNING id",[id,context.instituteId]);
  if(!result.rowCount)return NextResponse.json({error:'Student not found or already archived'},{status:404});
  return NextResponse.json({success:true,archived:true});
 }catch(error){console.error('DELETE /api/students/[id] failed',error);return NextResponse.json({error:'Unable to archive student'},{status:500});}
}
