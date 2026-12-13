'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';

type Batch = { id: string; name: string; course_name?: string | null };
type StudentAttendance = { student_id: string; student_name: string; status: 'present'|'absent'|'late'|'leave'|null };
const today = () => new Date().toLocaleDateString('en-CA');

export default function Attendance() {
  const [batches,setBatches] = useState<Batch[]>([]);
  const [batchId,setBatchId] = useState('');
  const [date,setDate] = useState(today());
  const [rows,setRows] = useState<StudentAttendance[]>([]);
  const [loading,setLoading] = useState(true);
  const [saving,setSaving] = useState(false);
  const [error,setError] = useState('');
  const [message,setMessage] = useState('');

  const load = useCallback(async () => {
    setLoading(true); setError(''); setMessage('');
    try {
      const batchResponse = await fetch('/api/batches',{cache:'no-store'});
      const batchData = await batchResponse.json();
      if (!batchResponse.ok) throw new Error(batchData.error || 'Unable to load batches');
      const active: Batch[] = (batchData.batches || []).filter((b:any)=>b.status==='active');
      setBatches(active);
      const selected = batchId && active.some(b=>b.id===batchId) ? batchId : active[0]?.id || '';
      setBatchId(selected);
      if (!selected) { setRows([]); return; }
      const response = await fetch('/api/attendance?date='+encodeURIComponent(date)+'&batch_id='+encodeURIComponent(selected),{cache:'no-store'});
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Unable to load attendance');
      setRows((data.attendance || []).map((r:any)=>({student_id:r.student_id,student_name:r.student_name,status:r.status || null})));
    } catch(e) { setError(e instanceof Error ? e.message : 'Something went wrong'); }
    finally { setLoading(false); }
  },[batchId,date]);

  useEffect(()=>{ void load(); },[load]);

  const marked = useMemo(()=>rows.filter(r=>r.status).length,[rows]);
  function setStatus(id:string,status:StudentAttendance['status']) {
    setRows(current=>current.map(r=>r.student_id===id?{...r,status}:r));
  }
  async function save() {
    if (!batchId || !rows.length) return;
    const incomplete = rows.filter(r=>!r.status);
    if (incomplete.length && !window.confirm(incomplete.length+' students are unmarked. Save only marked students?')) return;
    const entries=rows.filter(r=>r.status).map(r=>({student_id:r.student_id,status:r.status}));
    if (!entries.length) return;
    setSaving(true); setError(''); setMessage('');
    try {
      const response=await fetch('/api/attendance',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({batch_id:batchId,date,entries})});
      const data=await response.json();
      if (!response.ok) throw new Error(data.error || 'Attendance save nahi hui');
      setMessage(entries.length+' students ki attendance save ho gayi.');
      await load();
    } catch(e) { setError(e instanceof Error?e.message:'Save failed'); }
    finally { setSaving(false); }
  }

  return <>
    <header className="top">Workspace　/　<b>Attendance</b><span>Daily class register</span></header>
    <div className="content">
      <div className="head"><div><div className="eyebrow">DAILY CLASS REGISTER</div><h1>Attendance</h1><p className="sub">Batch-wise attendance mark karein aur saved records update karein.</p></div></div>
      <section className="panel" style={{marginTop:22}}>
        <div className="formGrid">
          <label className="fieldLabel">Batch<select className="formInput" value={batchId} onChange={e=>setBatchId(e.target.value)}><option value="">Select batch</option>{batches.map(b=><option key={b.id} value={b.id}>{b.name}{b.course_name?' · '+b.course_name:''}</option>)}</select></label>
          <label className="fieldLabel">Attendance date<input className="formInput" type="date" value={date} onChange={e=>setDate(e.target.value)} max={today()} /></label>
        </div>
        <div className="toolbar" style={{marginTop:18}}><span className="muted">{rows.length} students · {marked} marked</span><button className="btn" onClick={()=>void save()} disabled={saving||loading||!rows.length||!marked}>{saving?'Saving…':'Save attendance'}</button></div>
        {error&&<p className="errorText" role="alert">{error}</p>}
        {message&&<p className="successText" role="status">{message}</p>}
        {loading?<div className="emptyState">Loading attendance…</div>:!batchId?<div className="emptyState"><h2>No active batch</h2><p className="sub">Attendance shuru karne ke liye pehle active batch aur students add karein.</p></div>:!rows.length?<div className="emptyState"><h2>No active students in this batch</h2><p className="sub">Students module mein is batch ko assign karein.</p></div>:
          <div className="tableWrap"><table><thead><tr><th>STUDENT</th><th>PRESENT</th><th>ABSENT</th><th>LATE</th><th>LEAVE</th></tr></thead><tbody>
            {rows.map(r=><tr key={r.student_id}><td><b>{r.student_name}</b></td>{(['present','absent','late','leave'] as const).map(s=><td key={s}><button type="button" className={r.status===s?'btn':'textButton'} aria-pressed={r.status===s} onClick={()=>setStatus(r.student_id,s)}>{s[0].toUpperCase()+s.slice(1)}</button></td>)}</tr>)}
          </tbody></table></div>}
      </section>
    </div>
  </>;
}
