// รวมรายชื่อที่ อสม. คัดกรองในวัน — เจ้าหน้าที่ตรวจรวมทีเดียว แล้วกด "นำเข้าทั้งหมด" (อนุมัติ → ส่งเข้าคิว → ลงฐาน JHCIS)
import { useMemo, useState } from 'react';
import { deleteField, doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { BadgeCheck, Users } from 'lucide-react';
import { db } from '../../firebase';
import { Modal } from '../../components/ui';
import SyncNowButton from '../../components/SyncNowButton';
import { ScreenerSelect, useJhcisStaff, lastScreener, rememberScreener } from '../../lib/jhcisStaff';
import { writeAudit } from '../../lib/audit';
import { todayStr } from '../../lib/thai';

const ST = { done: ['นำเข้าแล้ว', 'bg-emerald-100 text-emerald-800'], queued: ['อยู่ในคิว', 'bg-sky-100 text-sky-800'], error: ['ผิดพลาด', 'bg-red-100 text-red-800'], pending: ['ยังไม่นำเข้า', 'bg-slate-100 text-slate-700'] };
const OVL = { normal: 'ปกติ', risk: 'กลุ่มเสี่ยง', high: 'เสี่ยงสูง', suspect: 'สงสัยป่วย' };
// รายการโครงการสาวไทยแก้มแดงที่ 2Q ผิดปกติ ไม่เข้าคิว (ลง JHCIS เอง)
const manualOnly = (r) => r.program === 'iron' && (r.q2a || r.q2b || r.q3);
const okCid = (r) => String(r.cid || '').replace(/\D/g, '').length === 13;

export default function AsmDaily({ rows, onClose }) {
  const [day, setDay] = useState(todayStr()); const [sel, setSel] = useState({}); const [msg, setMsg] = useState(''); const [busy, setBusy] = useState(false);
  const staff = useJhcisStaff(); const [scr, setScr] = useState(lastScreener());
  const sp = (staff.list || []).find((x) => x.username === (scr || staff.def));
  const list = useMemo(() => rows.filter((r) => r.source === 'asm' && String(r.screenDate || '').slice(0, 10) === day).sort((a, b) => String(a.asmName || '').localeCompare(String(b.asmName || ''), 'th') || String(a.name || '').localeCompare(String(b.name || ''), 'th')), [rows, day]);
  const groups = useMemo(() => { const m = new Map(); list.forEach((r) => { const k = r.asmName || '(ไม่ระบุ อสม.)'; if (!m.has(k)) m.set(k, []); m.get(k).push(r); }); return [...m.entries()]; }, [list]);
  const open = list.filter((r) => r.jhcis !== 'done');
  const pendingReview = open.filter((r) => r.review !== 'approved');
  const picked = (r) => sel[r.id] !== false; // ค่าเริ่มต้นเลือกทุกรายการที่ยังไม่นำเข้า
  const chosen = open.filter(picked);
  const bad = chosen.filter((r) => !okCid(r) || manualOnly(r));
  const go = chosen.filter((r) => okCid(r) && !manualOnly(r));
  const approveOnly = async () => {
    setBusy(true); setMsg('');
    try {
      const need = chosen.filter((r) => r.review !== 'approved');
      for (let i = 0; i < need.length; i += 400) { const b = writeBatch(db); need.slice(i, i + 400).forEach((r) => b.update(doc(db, 'ncdScreenings', r.id), { review: 'approved' })); await b.commit(); }
      await writeAudit({ action: 'update', module: 'ncd-screening', label: `ตรวจแล้ว (อนุมัติ) รายการ อสม. ${need.length} ราย วันที่ ${day}` });
      setMsg(`ทำเครื่องหมาย “ตรวจแล้ว” ${need.length} รายการ`);
    } catch (e) { setMsg(e.message || 'ไม่สำเร็จ'); } finally { setBusy(false); }
  };
  // อนุมัติ + ส่งเข้าคิวในครั้งเดียว (เรียกก่อนสั่งลงฐาน)
  const before = async () => {
    for (let i = 0; i < go.length; i += 400) {
      const b = writeBatch(db);
      go.slice(i, i + 400).forEach((r) => { const u = { review: 'approved', jhcis: 'queued', queuedAt: serverTimestamp(), jhcisError: deleteField() }; if (sp && !r.screener?.username) u.screener = { username: sp.username, name: sp.personName || sp.name || '', provider: sp.provider || '' }; b.update(doc(db, 'ncdScreenings', r.id), u); });
      await b.commit();
    }
    if (sp) rememberScreener(sp.username);
    await writeAudit({ action: 'update', module: 'ncd-screening', label: `นำเข้า JHCIS ทั้งหมด รายการ อสม. ${go.length} ราย วันที่ ${day}` });
  };
  return (
    <Modal title="รวมรายชื่อที่ อสม. คัดกรอง — ตรวจก่อนนำเข้า" onClose={onClose} footer={<button className="btn btn-outline" onClick={onClose}>ปิด</button>}>
      <div className="space-y-3 text-sm">
        <div className="flex flex-wrap items-end gap-3">
          <div><label htmlFor="ad-day" className="mb-1 block font-medium">วันที่คัดกรอง</label><input id="ad-day" type="date" className="input" value={day} max={todayStr()} onChange={(e) => { setDay(e.target.value); setSel({}); }} /></div>
          <button type="button" className="btn btn-outline" onClick={() => setDay(todayStr())}>วันนี้</button>
        </div>
        <div className="grid grid-cols-2 gap-2 text-center sm:grid-cols-4">
          {[['ทั้งหมดในวันนี้', list.length, 'bg-slate-50 text-slate-700'], ['รอตรวจ', pendingReview.length, pendingReview.length ? 'bg-amber-50 text-amber-700' : 'bg-slate-50 text-slate-500'], ['นำเข้าแล้ว', list.length - open.length, 'bg-emerald-50 text-emerald-700'], ['อสม. ที่ส่งมา', groups.length, 'bg-sky-50 text-sky-700']].map(([l, v, t]) => <div key={l} className={`rounded-xl p-3 ${t}`}><div className="text-2xl font-extrabold tabular-nums">{v}</div><div className="text-xs">{l}</div></div>)}
        </div>
        {!list.length && <p className="rounded-xl bg-slate-100 p-4 text-center text-slate-500">ไม่มีรายการที่ อสม. คัดกรองในวันที่เลือก</p>}
        {groups.map(([asm, rs]) => (
          <section key={asm} className="rounded-xl border border-slate-200">
            <div className="flex items-center justify-between gap-2 rounded-t-xl bg-slate-50 px-3 py-2"><b className="flex items-center gap-2"><Users className="h-4 w-4 text-slate-500" /> อสม. {asm}</b><span className="text-xs text-slate-500">{rs.length} ราย</span></div>
            <ul className="divide-y">
              {rs.map((r) => { const [stT, stC] = ST[r.jhcis] || ST.pending; const dis = r.jhcis === 'done'; return (
                <li key={r.id}><label className={`flex min-h-12 items-center gap-3 px-3 py-2 ${dis ? 'opacity-60' : 'cursor-pointer'}`}>
                  <input type="checkbox" className="h-5 w-5" disabled={dis} checked={!dis && picked(r)} onChange={(e) => setSel((s) => ({ ...s, [r.id]: e.target.checked }))} />
                  <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{r.name} <span className="text-xs font-normal text-slate-500">ม.{r.villageNo || '-'} · {r.program === 'iron' ? 'สาวไทยแก้มแดง' : 'NCD'}{r.overall ? ` · ${OVL[r.overall] || r.overall}` : ''}</span></span>
                    <span className="block text-xs text-slate-500">{!okCid(r) ? <b className="text-red-600">ไม่มีเลขบัตร 13 หลัก · </b> : null}{manualOnly(r) ? <b className="text-amber-700">2Q ผิดปกติ ต้องลง JHCIS เอง · </b> : null}{r.review === 'approved' ? 'ตรวจแล้ว' : 'รอตรวจ'}</span></span>
                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-bold ${stC}`}>{stT}</span>
                </label></li>
              ); })}
            </ul>
          </section>
        ))}
        {open.length > 0 && (
          <div className="space-y-2 rounded-xl bg-emerald-50 p-3 ring-1 ring-emerald-200">
            <ScreenerSelect id="ad-screener" value={scr} onChange={setScr} list={staff.list} err={staff.err} def={staff.def} />
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" className="btn btn-outline" disabled={busy || !chosen.some((r) => r.review !== 'approved')} onClick={approveOnly}><BadgeCheck className="h-4 w-4" /> ตรวจแล้ว ({chosen.filter((r) => r.review !== 'approved').length})</button>
              <SyncNowButton kinds={['ncdimport']} label={`นำเข้าทั้งหมด (${go.length} ราย)`} doneText="ลงฐาน JHCIS ล่าสุด" before={before} disabled={!go.length} />
            </div>
            <p className="text-xs text-emerald-900">“นำเข้าทั้งหมด” = ตรวจแล้ว → ส่งเข้าคิว → ลงฐาน JHCIS ให้ทุกรายการที่เลือก (ติ๊กออกได้ถ้าต้องการยกเว้นราย)</p>
            {bad.length > 0 && <p className="text-xs text-amber-800">ข้าม {bad.length} ราย (ไม่มีเลขบัตร 13 หลัก หรือ 2Q ผิดปกติ) — แก้แล้วจึงนำเข้า</p>}
          </div>
        )}
        {msg && <p className="text-xs text-emerald-700" role="status">{msg}</p>}
      </div>
    </Modal>
  );
}
