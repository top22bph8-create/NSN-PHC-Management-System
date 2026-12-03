// เจ้าหน้าที่ผู้ให้บริการคัดกรอง — รายชื่อจาก JHCIS (ตาราง user) ที่ "ตรงกับทะเบียนบุคลากรของเรา" เท่านั้นจึงเลือกได้
// ค่าเริ่มต้นเก็บที่ settings/ncdScreener (ตั้งโดย Super Admin) ใช้เมื่อรายการยังไม่ระบุผู้คัดกรอง
import { useEffect, useMemo, useState } from 'react';
import { collection, doc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';
import { UserCheck } from 'lucide-react';
import { db } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { normalizeRole } from './roles';
import { fullName, splitPrefix } from './people';
import { writeAudit } from './audit';
import { jhcisStaffList } from './ncdPublic';
import { Modal } from '../components/ui';

const KEY = 'nsn.screener';
export const lastScreener = () => { try { return localStorage.getItem(KEY) || ''; } catch { return ''; } };
export const rememberScreener = (u) => { try { localStorage.setItem(KEY, u || ''); } catch { /* ไม่เป็นไร */ } };
export const staffLabel = (s) => (s ? `${s.name || s.username} (${s.username})` : '');
const norm = (n) => splitPrefix(String(n || '')).rest.replace(/\s+/g, '');
const toks = (n) => splitPrefix(String(n || '')).rest.split(/\s+/).filter(Boolean);
// ชื่อใน JHCIS ตรงกับทะเบียนบุคลากร = ชื่อเต็มเท่ากัน (ไม่นับคำนำหน้า/ช่องว่าง) หรือมีทั้งชื่อและนามสกุลครบ
function matchPerson(staff, users) {
  const a = norm(staff.name); if (!a) return null; const t = toks(staff.name);
  return users.find((u) => { const b = norm(fullName(u)); return b && (a === b || (t.length >= 2 && t.every((x) => b.includes(x)))); }) || null;
}

export function useJhcisStaff() {
  const [raw, setRaw] = useState(null); const [err, setErr] = useState(''); const [users, setUsers] = useState([]); const [def, setDef] = useState('');
  useEffect(() => { let live = true; jhcisStaffList({}).then((r) => live && setRaw(r?.list || [])).catch((e) => { if (live) { setRaw([]); setErr(e.message || 'โหลดรายชื่อไม่สำเร็จ'); } }); return () => { live = false; }; }, []);
  useEffect(() => onSnapshot(collection(db, 'users'), (s) => setUsers(s.docs.map((d) => d.data()).filter((u) => u.role !== 'pending')), () => setUsers([])), []);
  useEffect(() => onSnapshot(doc(db, 'settings', 'ncdScreener'), (d) => setDef(d.exists() ? d.data().username || '' : ''), () => setDef('')), []);
  const all = useMemo(() => (raw ? raw.map((s) => { const p = matchPerson(s, users); return { ...s, matched: !!p, personName: p ? fullName(p) : '', position: p?.position || '' }; }) : null), [raw, users]);
  const list = useMemo(() => (all ? all.filter((s) => s.matched) : null), [all]);
  return { list, all, err, def };
}

// ช่องเลือกผู้คัดกรอง value = username (เลือกได้เฉพาะคนที่พบในทะเบียนบุคลากร)
export function ScreenerSelect({ id, value, onChange, list, err, def }) {
  const v = value || def || '';
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-medium">เจ้าหน้าที่ผู้คัดกรอง (ลงแฟ้มผู้ให้บริการใน JHCIS)</label>
      <select id={id} className="input" value={v} onChange={(e) => onChange(e.target.value)} disabled={!list}>
        <option value="">{list ? '— ใช้ค่าเริ่มต้นของระบบ —' : 'กำลังโหลด...'}</option>
        {(list || []).map((s) => <option key={s.username} value={s.username}>{staffLabel(s)}{s.username === def ? ' ★ ค่าเริ่มต้น' : ''}</option>)}
      </select>
      {list && !list.length && <p className="mt-1 text-xs text-amber-700">{err || 'ยังไม่มีเจ้าหน้าที่ที่ตรงกับทะเบียนบุคลากร — รัน staff-sync.bat ที่เครื่อง JHCIS หรือตรวจชื่อในทะเบียนบุคลากร'}</p>}
    </div>
  );
}

// ปุ่ม + หน้าต่างกำหนดค่าเริ่มต้นผู้คัดกรอง
export function ScreenerDefaultButton({ className = 'btn btn-outline' }) {
  const [open, setOpen] = useState(false);
  const { all, def, err } = useJhcisStaff(); const { profile } = useAuth(); const canSet = normalizeRole(profile?.role) === 'super_admin';
  const [pick, setPick] = useState(null); const [busy, setBusy] = useState(false); const [msg, setMsg] = useState('');
  const cur = pick ?? def;
  const save = async () => {
    setBusy(true); setMsg('');
    try {
      const s = (all || []).find((x) => x.username === cur && x.matched);
      await setDoc(doc(db, 'settings', 'ncdScreener'), s ? { username: s.username, name: s.personName || s.name, provider: s.provider || '', updatedAt: serverTimestamp() } : { username: '', updatedAt: serverTimestamp() });
      rememberScreener(s?.username || ''); await writeAudit({ action: 'update', module: 'ncd-screening', label: `ตั้งผู้คัดกรองเริ่มต้น: ${s ? s.personName || s.name : '(ไม่กำหนด)'}` });
      setMsg('บันทึกแล้ว');
    } catch (e) { setMsg(e.message || 'บันทึกไม่สำเร็จ'); } finally { setBusy(false); }
  };
  return (<>
    <button type="button" className={className} onClick={() => setOpen(true)}><UserCheck className="h-4 w-4" /> กำหนดผู้คัดกรองเริ่มต้น</button>
    {open && (
      <Modal title="กำหนดเจ้าหน้าที่ผู้คัดกรองเริ่มต้น" onClose={() => setOpen(false)} footer={<><button className="btn btn-primary" disabled={busy || !canSet} onClick={save}>บันทึก</button><button className="btn btn-outline" onClick={() => setOpen(false)}>ปิด</button></>}>
        <div className="space-y-3 text-sm">
          <p className="rounded-xl bg-sky-50 p-3 text-xs text-sky-900 ring-1 ring-sky-200">ใช้เป็นผู้ให้บริการในแฟ้ม JHCIS เมื่อรายการยังไม่ได้ระบุผู้คัดกรอง ตรวจชื่อจาก JHCIS กับ<b>ทะเบียนบุคลากร</b>ของเรา — ชื่อที่ไม่พบในทะเบียนจะไม่นำมาเป็นเจ้าหน้าที่ (เลือกไม่ได้)</p>
          {!canSet && <p className="rounded-xl bg-amber-50 p-3 text-xs text-amber-800">เฉพาะ Super Admin ที่บันทึกค่าเริ่มต้นได้</p>}
          {!all ? <p className="text-slate-500">กำลังโหลด...</p> : !all.length ? <p className="rounded-xl bg-slate-100 p-4 text-center text-slate-500">{err || 'ยังไม่มีรายชื่อจาก JHCIS — รัน staff-sync.bat ที่เครื่อง JHCIS'}</p> : (
            <ul className="space-y-1.5">
              <li><label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border p-2.5"><input type="radio" name="scr" checked={!cur} onChange={() => setPick('')} /> <span>ไม่กำหนด (ใช้ผู้ใช้เริ่มต้นของระบบ)</span></label></li>
              {all.map((s) => (
                <li key={s.username}><label className={`flex min-h-11 items-center gap-3 rounded-xl border p-2.5 ${s.matched ? 'cursor-pointer' : 'bg-slate-50 opacity-70'}`}>
                  <input type="radio" name="scr" disabled={!s.matched} checked={cur === s.username} onChange={() => setPick(s.username)} />
                  <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{s.name || s.username} <span className="font-mono text-xs font-normal text-slate-500">({s.username})</span></span>
                    <span className="block text-xs text-slate-500">{s.matched ? `✓ ตรงกับทะเบียนบุคลากร: ${s.personName}${s.position ? ` · ${s.position}` : ''}` : '✗ ไม่พบในทะเบียนบุคลากร — ไม่นำมาเป็นเจ้าหน้าที่'}</span></span>
                  {s.username === def && <span className="rounded bg-emerald-100 px-1.5 text-xs font-bold text-emerald-700">ค่าเริ่มต้น</span>}
                </label></li>
              ))}
            </ul>
          )}
          {msg && <p className="text-xs text-emerald-700" role="status">{msg}</p>}
        </div>
      </Modal>
    )}
  </>);
}
