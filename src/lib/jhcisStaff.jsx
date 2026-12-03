// รายชื่อเจ้าหน้าที่ (ผู้ให้บริการ) จาก JHCIS — ใช้เลือก "ผู้คัดกรอง" เพื่อลงแฟ้มผู้ให้บริการตอนนำเข้า JHCIS
import { useEffect, useState } from 'react';
import { jhcisStaffList } from './ncdPublic';

const KEY = 'nsn.screener';
export const lastScreener = () => { try { return localStorage.getItem(KEY) || ''; } catch { return ''; } };
export const rememberScreener = (u) => { try { localStorage.setItem(KEY, u || ''); } catch { /* ไม่เป็นไร */ } };
export const staffLabel = (s) => (s ? `${s.name || s.username} (${s.username})` : '');

export function useJhcisStaff() {
  const [list, setList] = useState(null); const [err, setErr] = useState('');
  useEffect(() => { let live = true; jhcisStaffList({}).then((r) => live && setList(r?.list || [])).catch((e) => { if (live) { setList([]); setErr(e.message || 'โหลดรายชื่อไม่สำเร็จ'); } }); return () => { live = false; }; }, []);
  return { list, err };
}

// ช่องเลือกผู้คัดกรอง value = username
export function ScreenerSelect({ id, value, onChange, list, err }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-medium">เจ้าหน้าที่ผู้คัดกรอง (ลงแฟ้มผู้ให้บริการใน JHCIS)</label>
      <select id={id} className="input" value={value || ''} onChange={(e) => onChange(e.target.value)} disabled={!list}>
        <option value="">{list ? '— ใช้ค่าเริ่มต้นของระบบ —' : 'กำลังโหลด...'}</option>
        {(list || []).map((s) => <option key={s.username} value={s.username}>{staffLabel(s)}</option>)}
      </select>
      {list && !list.length && <p className="mt-1 text-xs text-amber-700">{err || 'ยังไม่มีรายชื่อเจ้าหน้าที่ — ให้รัน staff-sync.bat ที่เครื่อง JHCIS 1 ครั้ง'}</p>}
    </div>
  );
}
