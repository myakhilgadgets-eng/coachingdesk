'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';

type Course={id:string;name:string;is_active:boolean};
type Batch={id:string;course_id:string|null;course_name:string|null;name:string;start_date:string|null;end_date:string|null;days_of_week:string[];start_time:string|null;end_time:string|null;room:string|null;capacity:number|null;status:string};
type Form={course_id:string;name:string;start_date:string;end_date:string;days_of_week:string[];start_time:string;end_time:string;room:string;capacity:string};
const blank:Form={course_id:'',name:'',start_date:'',end_date:'',days_of_week:[],start_time:'',end_time:'',room:'',capacity:''};
const weekdays=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
export default function Batches(){
 const [batches,setBatches]=useState<Batch[]>([]),[courses,setCourses]=useState<Course[]>([]);
 const [form,setForm]=useState<Form>(blank),[editing,setEditing]=useState<string|null>(null),[open,setOpen]=useState(false);
 const [loading,setLoading]=useState(true),[saving,setSaving]=useState(false),[query,setQuery]=useState('');
 const [error,setError]=useState(''),[message,setMessage]=useState('');
 const load=useCallback(async()=>{
  setLoading(true);setError('');
  try{
   const [br,cr]=await Promise.all([fetch('/api/batches',{cache:'no-store'}),fetch('/api/courses',{cache:'no-store'})]);
   const [bd,cd]=await Promise.all([br.json(),cr.json()]);
   if(!br.ok)throw new Error(bd.error||'Batches load nahi hue');
   if(!cr.ok)throw new Error(cd.error||'Courses load nahi hue');
   setBatches(bd.batches||[]);setCourses((cd.courses||[]).filter((c:Course)=>c.is_active));
  }catch(e){setError(e instanceof Error?e.message:'Data load nahi hua');}
  finally{setLoading(false);}
 },[]);
 useEffect(()=>{void load();},[load]);
 const filtered=useMemo(()=>batches.filter(b=>[b.name,b.course_name,b.room].some(v=>(v||'').toLowerCase().includes(query.toLowerCase()))),[batches,query]);
 const active=batches.filter(b=>b.status==='active');
 function add(){setEditing(null);setForm(blank);setError('');setMessage('');setOpen(true);}
 function edit(b:Batch){setEditing(b.id);setForm({course_id:b.course_id||'',name:b.name,start_date:b.start_date?.slice(0,10)||'',end_date:b.end_date?.slice(0,10)||'',days_of_week:b.days_of_week||[],start_time:b.start_time?.slice(0,5)||'',end_time:b.end_time?.slice(0,5)||'',room:b.room||'',capacity:b.capacity?String(b.capacity):''});setError('');setMessage('');setOpen(true);}
 async function save(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault();setSaving(true);setError('');setMessage('');
  try{const res=await fetch(editing?'/api/batches/'+editing:'/api/batches',{method:editing?'PATCH':'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(form)});const data=await res.json();if(!res.ok)throw new Error(data.error||'Batch save nahi hua');setOpen(false);setForm(blank);setEditing(null);setMessage(editing?'Batch update ho gaya.':'Batch create ho gaya.');await load();}
  catch(e){setError(e instanceof Error?e.message:'Batch save nahi hua');}finally{setSaving(false);}
 }
 async function archive(b:Batch){if(!window.confirm(b.name+' ko archive karein? Student enrolment aur attendance history safe rahegi.'))return;setError('');setMessage('');try{const res=await fetch('/api/batches/'+b.id,{method:'DELETE'});const data=await res.json();if(!res.ok)throw new Error(data.error||'Archive nahi hua');setMessage('Batch archive ho gaya.');await load();}catch(e){setError(e instanceof Error?e.message:'Archive nahi hua');}}
 function toggleDay(day:string){setForm(f=>({...f,days_of_week:f.days_of_week.includes(day)?f.days_of_week.filter(d=>d!==day):[...f.days_of_week,day]}));}
 return <>
  <header className="top">Academic setup　/　<b>Batches</b></header>
  <div className="content">
   <div className="head"><div><div className="eyebrow">ACADEMIC SCHEDULING</div><h1>Batches</h1><p className="sub">Course-wise classes, schedule, room aur capacity manage karein.</p></div><button className="btn" onClick={add}>＋ Add batch</button></div>
   <div className="grid"><div className="card"><div className="muted">Total batches</div><div className="value">{batches.length}</div></div><div className="card"><div className="muted">Active batches</div><div className="value">{active.length}</div></div><div className="card"><div className="muted">Archived</div><div className="value">{batches.length-active.length}</div></div></div>
   <section className="panel">
    <div className="toolbar"><input className="search" placeholder="Search batch, course or room..." value={query} onChange={e=>setQuery(e.target.value)}/><span className="muted">{filtered.length} batches</span><button className="btn btnSecondary" onClick={()=>void load()}>Refresh</button></div>
    {message&&<p className="successText" role="status">{message}</p>}{error&&!open&&<p className="errorText" role="alert">{error}</p>}
    {loading?<p className="emptyState">Loading batches…</p>:filtered.length===0?<div className="emptyState"><h2>{query?'No matching batches':'No batches yet'}</h2><p className="sub">{query?'Try another search.':'Create a batch under one of your active courses.'}</p>{!query&&<button className="btn" onClick={add}>＋ Add first batch</button>}</div>:
    <div className="tableWrap"><table><thead><tr><th>BATCH</th><th>COURSE</th><th>SCHEDULE</th><th>DATES</th><th>ROOM / CAPACITY</th><th>STATUS</th><th>ACTIONS</th></tr></thead><tbody>
     {filtered.map(b=><tr key={b.id}><td><b>{b.name}</b></td><td>{b.course_name||'—'}</td><td>{(b.days_of_week||[]).join(', ')||'Not set'}<br/><span className="muted">{b.start_time?b.start_time.slice(0,5):'—'}{b.end_time?' – '+b.end_time.slice(0,5):''}</span></td><td>{b.start_date?new Date(b.start_date).toLocaleDateString('en-IN'):'—'}<br/><span className="muted">{b.end_date?'to '+new Date(b.end_date).toLocaleDateString('en-IN'):'No end date'}</span></td><td>{b.room||'—'}<br/><span className="muted">{b.capacity?b.capacity+' seats':'No limit'}</span></td><td><span className={b.status==='active'?'tag':'statusTag'}>{b.status}</span></td><td>{b.status==='active'?<><button className="textButton" onClick={()=>edit(b)}>Edit</button><button className="textButton dangerText" onClick={()=>void archive(b)}>Archive</button></>:<span className="muted">Read only</span>}</td></tr>)}
    </tbody></table></div>}
   </section>
   <section className="panel" style={{marginTop:16}}><h2>Batch scheduling note</h2><p className="sub">Schedule details are saved. Automatic teacher conflict checks and timetable calendar will be added in a later QA phase.</p></section>
  </div>
  {open&&<div className="modalBackdrop" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget)setOpen(false);}}>
   <section className="modal" role="dialog" aria-modal="true" aria-labelledby="batchFormTitle">
    <div className="modalHead"><div><h2 id="batchFormTitle">{editing?'Edit batch':'Create batch'}</h2><p className="sub">Batch details and weekly schedule</p></div><button className="closeButton" onClick={()=>setOpen(false)} aria-label="Close">×</button></div>
    <form onSubmit={save}>
     <label className="fieldLabel">Batch name *<input className="formInput" required maxLength={120} autoFocus value={form.name} onChange={e=>setForm({...form,name:e.target.value})} placeholder="e.g. Class 12 - Morning"/></label>
     <label className="fieldLabel">Course<select className="formInput" value={form.course_id} onChange={e=>setForm({...form,course_id:e.target.value})}><option value="">Select course (optional)</option>{courses.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
     <div className="formGrid"><label className="fieldLabel">Start date<input className="formInput" type="date" value={form.start_date} onChange={e=>setForm({...form,start_date:e.target.value})}/></label><label className="fieldLabel">End date<input className="formInput" type="date" min={form.start_date||undefined} value={form.end_date} onChange={e=>setForm({...form,end_date:e.target.value})}/></label></div>
     <div className="fieldLabel">Class days<div style={{display:'flex',flexWrap:'wrap',gap:7}}>{weekdays.map(d=><button key={d} type="button" className={form.days_of_week.includes(d)?'btn':'secondaryButton'} onClick={()=>toggleDay(d)} aria-pressed={form.days_of_week.includes(d)}>{d}</button>)}</div></div>
     <div className="formGrid"><label className="fieldLabel">Start time<input className="formInput" type="time" value={form.start_time} onChange={e=>setForm({...form,start_time:e.target.value})}/></label><label className="fieldLabel">End time<input className="formInput" type="time" min={form.start_time||undefined} value={form.end_time} onChange={e=>setForm({...form,end_time:e.target.value})}/></label></div>
     <div className="formGrid"><label className="fieldLabel">Room / classroom<input className="formInput" maxLength={80} value={form.room} onChange={e=>setForm({...form,room:e.target.value})} placeholder="e.g. Room 2"/></label><label className="fieldLabel">Capacity<input className="formInput" type="number" min="1" max="10000" value={form.capacity} onChange={e=>setForm({...form,capacity:e.target.value})} placeholder="Optional"/></label></div>
     {error&&<p className="errorText" role="alert">{error}</p>}
     <div className="modalActions"><button type="button" className="secondaryButton" onClick={()=>setOpen(false)}>Cancel</button><button className="btn" disabled={saving}>{saving?'Saving…':editing?'Save changes':'Create batch'}</button></div>
    </form>
   </section>
  </div>}
 </>;
}
