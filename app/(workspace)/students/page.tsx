'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';

type Student = {
  id: string; student_name: string; phone: string | null; email: string | null; batch_id?: string | null;
  guardian_name: string | null; guardian_phone: string | null; status: string;
  admission_date?: string; batch_name?: string | null; course_name?: string | null;
};
type BatchOption = { id: string; name: string; course_name?: string | null; status: string };
type FormState = { student_name: string; phone: string; email: string; guardian_name: string; guardian_phone: string; status: string; batch_id: string };
const blank: FormState = { student_name: '', phone: '', email: '', guardian_name: '', guardian_phone: '', status: 'active', batch_id: '' };

export default function Students() {
  const [students, setStudents] = useState<Student[]>([]);
  const [batches, setBatches] = useState<BatchOption[]>([]);
  const [query, setQuery] = useState('');
  const [form, setForm] = useState<FormState>(blank);
  const [editing, setEditing] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const [response, batchResponse] = await Promise.all([fetch('/api/students', { cache: 'no-store' }), fetch('/api/batches', { cache: 'no-store' })]);
      const [data, batchData] = await Promise.all([response.json(), batchResponse.json()]);
      if (!response.ok) throw new Error(data.error || 'Students load nahi ho paaye.');
      setStudents(data.students || []);
      setBatches((batchData.batches || []).filter((b: BatchOption) => b.status === 'active'));
    } catch (e) { setError(e instanceof Error ? e.message : 'Something went wrong'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const filtered = useMemo(() => students.filter(s =>
    [s.student_name, s.phone, s.email, s.guardian_name, s.batch_name, s.course_name]
      .some(v => (v || '').toLowerCase().includes(query.toLowerCase()))
  ), [students, query]);

  function startAdd() { setEditing(null); setForm(blank); setError(''); setOpen(true); }
  function startEdit(s: Student) {
    setEditing(s.id);
    setForm({ student_name: s.student_name, phone: s.phone || '', email: s.email || '',
      guardian_name: s.guardian_name || '', guardian_phone: s.guardian_phone || '', status: s.status, batch_id: s.batch_id || '' });
    setError(''); setOpen(true);
  }

  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setSaving(true); setError('');
    try {
      const response = await fetch(editing ? `/api/students/${editing}` : '/api/students', {
        method: editing ? 'PATCH' : 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, batch_id: form.batch_id || null }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Save nahi ho paaya.');
      setOpen(false); setForm(blank); setEditing(null); await load();
    } catch (e) { setError(e instanceof Error ? e.message : 'Something went wrong'); }
    finally { setSaving(false); }
  }

  async function remove(s: Student) {
    if (!window.confirm(`Archive ${s.student_name}? Student data aur linked fee/attendance history safe rahegi.`)) return;
    setError('');
    try {
      const response = await fetch(`/api/students/${s.id}`, { method: 'DELETE' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Delete nahi ho paaya.');
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : 'Delete failed'); }
  }

  return <>
    <header className="top">Workspace　/　<b>Students</b><span>Student directory</span></header>
    <div className="content">
      <div className="head"><div><div className="eyebrow">STUDENT DIRECTORY</div><h1>Students</h1><p className="sub">Manage real student profiles and enrolments.</p></div><button className="btn" onClick={startAdd}>＋ Add student</button></div>
      <div className="grid">
        <div className="card"><div className="muted">Total students</div><div className="value">{students.length}</div></div>
        <div className="card"><div className="muted">Active students</div><div className="value">{students.filter(s => s.status === 'active').length}</div></div>
        <div className="card"><div className="muted">Inactive</div><div className="value">{students.filter(s => s.status === 'inactive').length}</div></div>
        <div className="card"><div className="muted">Completed</div><div className="value">{students.filter(s => s.status === 'completed').length}</div></div>
      </div>
      <section className="panel">
        <div className="toolbar"><input className="search" placeholder="Search name, phone, email or batch..." value={query} onChange={e => setQuery(e.target.value)} /><span className="muted">{filtered.length} records</span></div>
        {error && !open && <p role="alert" className="errorText">{error}</p>}
        {loading ? <p className="emptyState">Loading students…</p> : filtered.length === 0 ? <div className="emptyState"><h2>{query ? 'No matching students' : 'No students yet'}</h2><p className="sub">{query ? 'Try another search.' : 'Add your first student to start managing admissions.'}</p>{!query && <button className="btn" onClick={startAdd}>＋ Add first student</button>}</div> :
          <div className="tableWrap"><table><thead><tr><th>STUDENT</th><th>CONTACT</th><th>COURSE / BATCH</th><th>STATUS</th><th>ACTIONS</th></tr></thead><tbody>
            {filtered.map(s => <tr key={s.id}><td><b>{s.student_name}</b><br/><span className="muted">{s.guardian_name ? `Guardian: ${s.guardian_name}` : 'Student'}</span></td><td>{s.phone || '—'}<br/><span className="muted">{s.email || s.guardian_phone || ''}</span></td><td>{s.course_name || '—'}<br/><span className="muted">{s.batch_name || 'No batch assigned'}</span></td><td><span className={s.status === 'active' ? 'tag' : 'statusTag'}>{s.status}</span></td><td><button className="textButton" onClick={() => startEdit(s)}>Edit</button><button className="textButton dangerText" onClick={() => void remove(s)}>Archive</button></td></tr>)}
          </tbody></table></div>}
      </section>
    </div>
    {open && <div className="modalBackdrop" role="presentation" onMouseDown={e => { if (e.target === e.currentTarget) setOpen(false); }}>
      <section className="modal" role="dialog" aria-modal="true" aria-labelledby="studentFormTitle">
        <div className="modalHead"><div><h2 id="studentFormTitle">{editing ? 'Edit student' : 'Add new student'}</h2><p className="sub">Student and guardian contact details</p></div><button className="closeButton" onClick={() => setOpen(false)} aria-label="Close">×</button></div>
        <form onSubmit={save}>
          <label className="fieldLabel">Student name *<input required autoFocus className="formInput" value={form.student_name} onChange={e => setForm({...form, student_name:e.target.value})} placeholder="Full name" /></label>
          <div className="formGrid"><label className="fieldLabel">Phone<input className="formInput" value={form.phone} onChange={e => setForm({...form,phone:e.target.value})} placeholder="Mobile number" /></label><label className="fieldLabel">Email<input type="email" className="formInput" value={form.email} onChange={e => setForm({...form,email:e.target.value})} placeholder="Email address" /></label></div>
          <div className="formGrid"><label className="fieldLabel">Guardian name<input className="formInput" value={form.guardian_name} onChange={e => setForm({...form,guardian_name:e.target.value})} placeholder="Parent / guardian" /></label><label className="fieldLabel">Guardian phone<input className="formInput" value={form.guardian_phone} onChange={e => setForm({...form,guardian_phone:e.target.value})} placeholder="Contact number" /></label></div>
          <label className="fieldLabel">Assign batch<select className="formInput" value={form.batch_id} onChange={e => setForm({...form,batch_id:e.target.value})}><option value="">No batch assigned</option>{batches.map(b => <option key={b.id} value={b.id}>{b.name}{b.course_name ? ' · ' + b.course_name : ''}</option>)}</select></label>
          {editing && <label className="fieldLabel">Status<select className="formInput" value={form.status} onChange={e => setForm({...form,status:e.target.value})}><option value="active">Active</option><option value="inactive">Inactive</option><option value="completed">Completed</option></select></label>}
          {error && <p className="errorText" role="alert">{error}</p>}
          <div className="modalActions"><button type="button" className="secondaryButton" onClick={() => setOpen(false)}>Cancel</button><button className="btn" disabled={saving}>{saving ? 'Saving…' : editing ? 'Save changes' : 'Add student'}</button></div>
        </form>
      </section>
    </div>}
  </>;
}
