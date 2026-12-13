'use client';

import { useEffect, useState } from 'react';

type Member = { user_id: string; name: string; email: string; role: string; created_at: string };
const roles = ['admin','receptionist','teacher','student'];

export default function TeamPage() {
  const [members,setMembers] = useState<Member[]>([]);
  const [currentUserId,setCurrentUserId] = useState('');
  const [currentRole,setCurrentRole] = useState('');
  const [loading,setLoading] = useState(true);
  const [busy,setBusy] = useState('');
  const [message,setMessage] = useState('');
  const [error,setError] = useState('');

  async function load() {
    setLoading(true); setError('');
    try {
      const res = await fetch('/api/team');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Team load nahi ho payi');
      setMembers(data.members || []); setCurrentUserId(data.currentUserId); setCurrentRole(data.currentRole);
    } catch (e) { setError(e instanceof Error ? e.message : 'Team load nahi ho payi'); }
    finally { setLoading(false); }
  }
  useEffect(()=>{ void load(); },[]);

  async function changeRole(userId:string,role:string) {
    setBusy(userId); setMessage(''); setError('');
    try {
      const res = await fetch('/api/team',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({user_id:userId,role})});
      const data = await res.json(); if (!res.ok) throw new Error(data.error || 'Role update nahi hua');
      setMessage('Member role update ho gaya.'); await load();
    } catch(e) { setError(e instanceof Error ? e.message : 'Role update nahi hua'); }
    finally { setBusy(''); }
  }
  async function removeMember(userId:string,name:string) {
    if (!window.confirm(name + ' ko institute team se remove karein?')) return;
    setBusy(userId); setMessage(''); setError('');
    try {
      const res = await fetch('/api/team',{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({user_id:userId})});
      const data = await res.json(); if (!res.ok) throw new Error(data.error || 'Member remove nahi hua');
      setMessage('Member team se remove ho gaya.'); await load();
    } catch(e) { setError(e instanceof Error ? e.message : 'Member remove nahi hua'); }
    finally { setBusy(''); }
  }

  return <><header className="top">Workspace　/　<b>Team</b></header><div className="content">
    <div className="eyebrow">PEOPLE & ACCESS</div><h1>Team management</h1>
    <p className="sub">Institute ke team members aur unke access roles manage karein.</p>
    <section className="panel" style={{marginTop:24}}>
      <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:12,flexWrap:'wrap'}}><div><h2>Team members</h2><p className="sub">Role changes isi institute tak limited hain.</p></div><button className="btn btnSecondary" onClick={()=>void load()}>Refresh</button></div>
      {message && <p role="status" className="successText">{message}</p>}{error && <p role="alert" className="errorText">{error}</p>}
      {loading ? <p className="sub">Loading team…</p> : members.length ? <div style={{overflowX:'auto'}}><table className="dataTable"><thead><tr><th>Member</th><th>Email</th><th>Role</th><th>Access</th></tr></thead><tbody>
        {members.map(member=><tr key={member.user_id}><td><b>{member.name}</b>{member.user_id===currentUserId?' (You)':''}</td><td>{member.email}</td><td>{member.role}</td><td>{member.role==='owner' ? <span className="sub">Protected</span> : currentRole==='owner'||currentRole==='admin' ? <div style={{display:'flex',gap:8,alignItems:'center',flexWrap:'wrap'}}><select aria-label={'Role for '+member.name} className="search" value={member.role} disabled={busy===member.user_id || (currentRole!=='owner' && member.role==='admin')} onChange={e=>void changeRole(member.user_id,e.target.value)}>{roles.filter(r=>currentRole==='owner'||r!=='admin').map(r=><option key={r} value={r}>{r}</option>)}</select>{currentRole==='owner'&&<button className="btn btnDanger" disabled={busy===member.user_id} onClick={()=>void removeMember(member.user_id,member.name)}>Remove</button>}</div>:<span className="sub">View only</span>}</td></tr>)}
      </tbody></table></div> : <p className="sub">Abhi team mein sirf aap hain. Staff invite flow agle step mein add hoga.</p>}
    </section>
    <section className="panel" style={{marginTop:16,maxWidth:760}}><h2>Role permissions</h2><p className="sub">Current access model</p>
      <ul style={{lineHeight:1.9,paddingLeft:20}}><li><b>Owner:</b> full institute control, team removal and admin assignment.</li><li><b>Admin:</b> day-to-day institute management and non-admin role changes.</li><li><b>Receptionist:</b> student and enquiry operations.</li><li><b>Teacher:</b> teaching and attendance role (module-level controls are being wired next).</li><li><b>Student:</b> student portal access (portal is a later step).</li></ul>
    </section>
  </div></>;
}
