'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';

type Course = { id:string; name:string; code:string|null; description:string|null; fee_amount:string|number; duration_months:number|null; is_active:boolean };
type Form = { name:string; code:string; description:string; fee_amount:string; duration_months:string };
const blank:Form = {name:'',code:'',description:'',fee_amount:'0',duration_months:''};

export default function Courses() {
  const [courses,setCourses]=useState<Course[]>([]);
  const [form,setForm]=useState<Form>(blank);
  const [editing,setEditing]=useState<string|null>(null);
  const [open,setOpen]=useState(false);
  const [loading,setLoading]=useState(true);
  const [saving,setSaving]=useState(false);
  const [query,setQuery]=useState('');
  const [error,setError]=useState('');
  const [message,setMessage]=useState('');

  const load=useCallback(async()=>{
    setLoading(true);setError('');
    try { const res=await fetch('/api/courses',{cache:'no-store'}); const data=await res.json(); if(!res.ok) throw new Error(data.error||'Courses load nahi hue'); setCourses(data.courses||[]); }
    catch(e){setError(e instanceof Error?e.message:'Courses load nahi hue');}
    finally{setLoading(false);}
  },[]);
  useEffect(()=>{void load();},[load]);

  const filtered=useMemo(()=>courses.filter(c=>[c.name,c.code,c.description].some(v=>(v||'').toLowerCase().includes(query.toLowerCase()))),[courses,query]);
  function add(){setEditing(null);setForm(blank);setError('');setOpen(true);}
  function edit(c:Course){setEditing(c.id);setForm({name:c.name,code:c.code||'',description:c.description||'',fee_amount:String(c.fee_amount),duration_months:c.duration_months?String(c.duration_months):''});setError('');setOpen(true);}
  async function save(e:React.FormEvent<HTMLFormElement>){
    e.preventDefault();setSaving(true);setError('');setMessage('');
    try{const res=await fetch(editing?'/api/courses/'+editing:'/api/courses',{method:editing?'PATCH':'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(form)});const data=await res.json();if(!res.ok)throw new Error(data.error||'Save nahi hua');setOpen(false);setForm(blank);setEditing(null);setMessage(editing?'Course update ho gaya.':'Course create ho gaya.');await load();}
    catch(e){setError(e instanceof Error?e.message:'Save nahi hua');}finally{setSaving(false);}
  }
  async function archive(c:Course){
    if(!window.confirm(c.name+' ko archive karein? Linked batches aur student history safe rahegi.'))return;
    setError('');setMessage('');
    try{const res=await fetch('/api/courses/'+c.id,{method:'DELETE'});const data=await res.json();if(!res.ok)throw new Error(data.error||'Archive nahi hua');setMessage('Course archive ho gaya.');await load();}
    catch(e){setError(e instanceof Error?e.message:'Archive nahi hua');}
  }

  const active=courses.filter(c=>c.is_active);
  return <>
    <header className="top">Manage　/　<b>Courses & batches</b></header>
    <div className="content">
      <div className="head"><div><div className="eyebrow">ACADEMIC SETUP</div><h1>Courses & batches</h1><p className="sub">Apne institute ke courses, fees aur duration manage karein.</p></div><button className="btn" onClick={add}>＋ Add course</button></div>
      <div className="grid"><div className="card"><div className="muted">Total courses</div><div className="value">{courses.length}</div></div><div className="card"><div className="muted">Active courses</div><div className="value">{active.length}</div></div><div className="card"><div className="muted">Archived</div><div className="value">{courses.length-active.length}</div></div></div>
      <section className="panel">
        <div className="toolbar"><input className="search" placeholder="Search course name or code..." value={query} onChange={e=>setQuery(e.target.value)}/><span className="muted">{filtered.length} courses</span><button className="btn btnSecondary" onClick={()=>void load()}>Refresh</button></div>
        {message&&<p className="successText" role="status">{message}</p>}{error&&!open&&<p className="errorText" role="alert">{error}</p>}
        {loading?<p className="emptyState">Loading courses…</p>:filtered.length===0?<div className="emptyState"><h2>{query?'No matching courses':'No courses yet'}</h2><p className="sub">{query?'Try another search.':'Add your first course to set up academic programs.'}</p>{!query&&<button className="btn" onClick={add}>＋ Add first course</button>}</div>:
        <div className="tableWrap"><table><thead><tr><th>COURSE</th><th>CODE</th><th>FEE</th><th>DURATION</th><th>STATUS</th><th>ACTIONS</th></tr></thead><tbody>
          {filtered.map(c=><tr key={c.id}><td><b>{c.name}</b><br/><span className="muted">{c.description||'No description'}</span></td><td>{c.code||'—'}</td><td>₹{Number(c.fee_amount).toLocaleString('en-IN')}</td><td>{c.duration_months?c.duration_months+' months':'—'}</td><td><span className={c.is_active?'tag':'statusTag'}>{c.is_active?'Active':'Archived'}</span></td><td>{c.is_active?<><button className="textButton" onClick={()=>edit(c)}>Edit</button><button className="textButton dangerText" onClick={()=>void archive(c)}>Archive</button></>:<span className="muted">Read only</span>}</td></tr>)}
        </tbody></table></div>}
      </section>
      <section className="panel" style={{marginTop:16}}><h2>Next academic setup</h2><p className="sub">Course management is now connected to the database. Batch scheduling, timetable and student enrolment will be wired in the next phase.</p></section>
    </div>
    {open&&<div className="modalBackdrop" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget)setOpen(false);}}>
      <section className="modal" role="dialog" aria-modal="true" aria-labelledby="courseFormTitle">
        <div className="modalHead"><div><h2 id="courseFormTitle">{editing?'Edit course':'Add course'}</h2><p className="sub">Course details, fee and duration</p></div><button className="closeButton" onClick={()=>setOpen(false)} aria-label="Close">×</button></div>
        <form onSubmit={save}>
          <label className="fieldLabel">Course name *<input className="formInput" required autoFocus maxLength={120} value={form.name} onChange={e=>setForm({...form,name:e.target.value})} placeholder="e.g. Class 12 Science"/></label>
          <div className="formGrid"><label className="fieldLabel">Course code<input className="formInput" maxLength={30} value={form.code} onChange={e=>setForm({...form,code:e.target.value})} placeholder="e.g. XII-SCI"/></label><label className="fieldLabel">Total fee (₹)<input className="formInput" type="number" min="0" step="0.01" required value={form.fee_amount} onChange={e=>setForm({...form,fee_amount:e.target.value})}/></label></div>
          <label className="fieldLabel">Duration (months)<input className="formInput" type="number" min="1" max="120" value={form.duration_months} onChange={e=>setForm({...form,duration_months:e.target.value})} placeholder="Optional"/></label>
          <label className="fieldLabel">Description<textarea className="formInput" rows={3} maxLength={1000} value={form.description} onChange={e=>setForm({...form,description:e.target.value})} placeholder="Subjects, board, program details..."/></label>
          {error&&<p className="errorText" role="alert">{error}</p>}
          <div className="modalActions"><button type="button" className="secondaryButton" onClick={()=>setOpen(false)}>Cancel</button><button className="btn" disabled={saving}>{saving?'Saving…':editing?'Save changes':'Create course'}</button></div>
        </form>
      </section>
    </div>}
  </>;
}
