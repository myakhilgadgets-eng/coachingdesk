import { NextResponse } from 'next/server';
import { headers } from 'next/headers';
import { randomUUID } from 'node:crypto';
import { auth } from '@/lib/auth';
import { db } from '@/lib/db';

async function context() {
  const session=await auth.api.getSession({headers:await headers()});
  if(!session?.user)return null;
  const result=await db.query('SELECT institute_id,role FROM institute_members WHERE user_id=$1 ORDER BY created_at ASC LIMIT 1',[session.user.id]);
  if(!result.rows[0])return null;
  return {instituteId:result.rows[0].institute_id as string,role:result.rows[0].role as string,userId:session.user.id};
}
const methods=['cash','upi','bank_transfer','card','cheque','other'];
export async function GET(){
  try{
    const ctx=await context();if(!ctx)return NextResponse.json({error:'Unauthorized'},{status:401});
    if(!['owner','admin','receptionist','teacher','student'].includes(ctx.role))return NextResponse.json({error:'Forbidden'},{status:403});
    const studentOnly=ctx.role==='student'?' AND s.user_id=$2':'';
    const params=ctx.role==='student'?[ctx.instituteId,ctx.userId]:[ctx.instituteId];
    const rows=await db.query(`SELECT p.id,p.student_id,p.amount,p.payment_date,p.payment_method,p.receipt_number,p.notes,p.created_at,s.student_name
      FROM fee_payments p JOIN students s ON s.id=p.student_id AND s.institute_id=p.institute_id
      WHERE p.institute_id=$1${studentOnly} ORDER BY p.payment_date DESC,p.created_at DESC LIMIT 500`,params);
    const totals=await db.query(`SELECT COALESCE(SUM(amount) FILTER(WHERE payment_date>=date_trunc('month',CURRENT_DATE)::date),0)::numeric AS month_total,
      COALESCE(SUM(amount),0)::numeric AS lifetime_total,COUNT(*)::int AS transactions
      FROM fee_payments WHERE institute_id=$1${ctx.role==='student'?' AND student_id IN (SELECT id FROM students WHERE user_id=$2 AND institute_id=$1)':''}`,params);
    return NextResponse.json({payments:rows.rows,totals:totals.rows[0]});
  }catch(e){console.error('GET /api/fees failed',e);return NextResponse.json({error:'Unable to load payments'},{status:500});}
}
export async function POST(request:Request){
  try{
    const ctx=await context();if(!ctx)return NextResponse.json({error:'Unauthorized'},{status:401});
    if(!['owner','admin','receptionist'].includes(ctx.role))return NextResponse.json({error:'Only owner, admin or receptionist can record payments'},{status:403});
    const body=await request.json(),studentId=typeof body.student_id==='string'?body.student_id:'',amount=Number(body.amount),method=typeof body.payment_method==='string'?body.payment_method:'cash';
    const date=typeof body.payment_date==='string'?body.payment_date:new Date().toISOString().slice(0,10);
    if(!studentId||!Number.isFinite(amount)||amount<=0||amount>100000000)return NextResponse.json({error:'Select a student and enter a valid payment amount'},{status:400});
    if(!methods.includes(method))return NextResponse.json({error:'Invalid payment method'},{status:400});
    if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||Number.isNaN(Date.parse(date))||date>new Date().toISOString().slice(0,10))return NextResponse.json({error:'Payment date is invalid or in the future'},{status:400});
    const receipt='CD-'+date.replaceAll('-','')+'-'+randomUUID().slice(0,8).toUpperCase();
    const result=await db.query(`INSERT INTO fee_payments(institute_id,student_id,amount,payment_date,payment_method,receipt_number,notes,received_by)
      SELECT $1,s.id,$3,$4,$5,$6,$7,$8 FROM students s WHERE s.id=$2 AND s.institute_id=$1 AND s.status<>'inactive'
      RETURNING id,student_id,amount,payment_date,payment_method,receipt_number,notes`,
      [ctx.instituteId,studentId,amount.toFixed(2),date,method,receipt,typeof body.notes==='string'?body.notes.trim().slice(0,500)||null:null,ctx.userId]);
    if(!result.rowCount)return NextResponse.json({error:'Active student not found in this institute'},{status:404});
    return NextResponse.json({payment:result.rows[0]},{status:201});
  }catch(e){console.error('POST /api/fees failed',e);return NextResponse.json({error:'Unable to record payment'},{status:500});}
}
