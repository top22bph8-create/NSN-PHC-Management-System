// คัดกรองไวรัสตับอักเสบ บี (HBsAg) และ ซี (Anti-HCV) — ผู้เกิดก่อน พ.ศ. 2535 ครั้งเดียวตลอดชีวิต
// กลุ่มเป้าหมายมาจากทะเบียน JHCIS (hep-targets.bat) · กดผล "ปกติ/ผิดปกติ" แยก บี/ซี → ระบบเติมผลแล็บ 0.0/1.0 + วิสิต Z11.5 + ค่าบริการ 36318/36331 ลง JHCIS อัตโนมัติ
// ใช้คิว Authen (QM smart) และคิวนำเข้า JHCIS ร่วมกับ NCD/สาวไทยแก้มแดง (แยกด้วย program='hep')
import { useCallback, useEffect, useMemo, useState } from 'react';
import { addDoc, collection, deleteDoc, doc, onSnapshot, serverTimestamp } from 'firebase/firestore';
import { DatabaseZap, FileSpreadsheet, KeyRound, Plus, Printer, RefreshCw, Trash2 } from 'lucide-react';
import { db } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { writeAudit } from '../lib/audit';
import { todayStr, fmtDate } from '../lib/thai';
import { ageFromBirth, calcBmi, validCid } from '../lib/ncdScreen';
import { PageHeader } from '../components/Logo';
import { exportXlsx } from '../lib/exportFile';
import { hepTargetStatus } from '../lib/ncdPublic';
import ThaiDateInput from '../components/ThaiDateInput';
import { Badge, ConfirmDialog, EmptyState, Modal, Spinner } from '../components/ui';
import { useVillages } from '../modules/outbreak/outbreakRefs';
import { Field } from './iron/IronFields';
import AuthenQueue from './ncd/AuthenQueue';
import HepReport, { HepVillageList, ageOf, resTxt } from './hep/HepReport';
import { hasLast, randomVitals } from '../lib/ironVitals';
import { JhcisModal } from './ncd/NcdTools';
import HepRegister from './hep/HepRegister';
import { QmLoginButton, WatchStarter } from '../components/SyncNowButton';
import { searchPeople } from '../lib/personSearch';

const ri = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a;
const normalExtra = () => ({ resp: String(ri(16, 20)), temp: (36 + ri(2, 9) / 10).toFixed(1) });
const EMPTY = () => ({ phone: '', cid: '', name: '', birthDate: '', villageNo: '', houseNo: '', screenDate: todayStr(), screenPlace: 'community', weight: '', height: '', waist: '', sbp1: '', dbp1: '', pulse: '', resp: '', temp: '', hbsag: '', hcv: '', note: '' });
const ST = { pending: ['รอส่งเข้าคิว', 'bg-slate-100 text-slate-700'], queued: ['อยู่ในคิว JHCIS', 'bg-sky-100 text-sky-800'], done: ['บันทึกใน JHCIS แล้ว', 'bg-emerald-100 text-emerald-800'], error: ['มีข้อผิดพลาด', 'bg-red-100 text-red-800'] };
const B = 'inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-semibold shadow-sm transition active:scale-95 disabled:opacity-50';
const BTN_P = `${B} bg-gradient-to-r from-amber-500 to-orange-500 text-white hover:brightness-105`;
const BTN_O = `${B} bg-white text-orange-700 ring-1 ring-orange-200 hover:bg-orange-50`;
const VTONE = [
  { emoji: '🏡', head: 'from-orange-100 to-orange-50', border: 'border-orange-200', soft: 'bg-orange-50', txt: 'text-orange-700', sub: 'text-orange-600', stroke: '#f97316', btn: 'bg-orange-100 text-orange-800 ring-1 ring-orange-200 hover:bg-orange-200' },
  { emoji: '🌳', head: 'from-emerald-100 to-emerald-50', border: 'border-emerald-200', soft: 'bg-emerald-50', txt: 'text-emerald-700', sub: 'text-emerald-600', stroke: '#10b981', btn: 'bg-emerald-100 text-emerald-800 ring-1 ring-emerald-200 hover:bg-emerald-200' },
  { emoji: '🌊', head: 'from-sky-100 to-sky-50', border: 'border-sky-200', soft: 'bg-sky-50', txt: 'text-sky-700', sub: 'text-sky-600', stroke: '#0ea5e9', btn: 'bg-sky-100 text-sky-800 ring-1 ring-sky-200 hover:bg-sky-200' },
  { emoji: '🪻', head: 'from-violet-100 to-violet-50', border: 'border-violet-200', soft: 'bg-violet-50', txt: 'text-violet-700', sub: 'text-violet-600', stroke: '#8b5cf6', btn: 'bg-violet-100 text-violet-800 ring-1 ring-violet-200 hover:bg-violet-200' },
  { emoji: '🌺', head: 'from-rose-100 to-rose-50', border: 'border-rose-200', soft: 'bg-rose-50', txt: 'text-rose-700', sub: 'text-rose-600', stroke: '#f43f5e', btn: 'bg-rose-100 text-rose-800 ring-1 ring-rose-200 hover:bg-rose-200' },
  { emoji: '🌻', head: 'from-amber-100 to-amber-50', border: 'border-amber-200', soft: 'bg-amber-50', txt: 'text-amber-700', sub: 'text-amber-600', stroke: '#f59e0b', btn: 'bg-amber-100 text-amber-800 ring-1 ring-amber-200 hover:bg-amber-200' },
  { emoji: '🌿', head: 'from-teal-100 to-teal-50', border: 'border-teal-200', soft: 'bg-teal-50', txt: 'text-teal-700', sub: 'text-teal-600', stroke: '#14b8a6', btn: 'bg-teal-100 text-teal-800 ring-1 ring-teal-200 hover:bg-teal-200' },
  { emoji: '🍇', head: 'from-fuchsia-100 to-fuchsia-50', border: 'border-fuchsia-200', soft: 'bg-fuchsia-50', txt: 'text-fuchsia-700', sub: 'text-fuchsia-600', stroke: '#d946ef', btn: 'bg-fuchsia-100 text-fuchsia-800 ring-1 ring-fuchsia-200 hover:bg-fuchsia-200' },
  { emoji: '🏔️', head: 'from-indigo-100 to-indigo-50', border: 'border-indigo-200', soft: 'bg-indigo-50', txt: 'text-indigo-700', sub: 'text-indigo-600', stroke: '#6366f1', btn: 'bg-indigo-100 text-indigo-800 ring-1 ring-indigo-200 hover:bg-indigo-200' },
];
function Ring({ pct, stroke, txt }) {
  const r = 18; const C = 2 * Math.PI * r; const v = Math.min(100, pct);
  return <div className="relative h-14 w-14 shrink-0"><svg viewBox="0 0 44 44" className="h-14 w-14 -rotate-90"><circle cx="22" cy="22" r={r} fill="none" stroke="#fff" strokeOpacity=".7" strokeWidth="5" /><circle cx="22" cy="22" r={r} fill="none" stroke={stroke} strokeWidth="5" strokeLinecap="round" strokeDasharray={`${(C * v) / 100} ${C}`} /></svg><span className={`absolute inset-0 grid place-items-center text-xs font-extrabold ${txt}`}>{pct}%</span></div>;
}
const MiniBar = ({ label, n, t, color }) => <div><div className="flex justify-between text-[11px] font-bold text-slate-700"><span>{label}</span><span className="tabular-nums">{n}/{t}</span></div><div className="h-2.5 overflow-hidden rounded-full bg-white ring-1 ring-slate-200"><div className={`h-full rounded-full ${color}`} style={{ width: `${t ? Math.min(100, (n / t) * 100) : 0}%`, minWidth: n ? '5px' : 0 }} /></div></div>;

// ปุ่มเลือกผลตรวจ: ปกติ (0.0) / ผิดปกติ (1.0) — กดแล้วระบบเติมค่าแล็บให้
function ResPick({ title, code, value, onChange, locked }) {
  const o = [['', 'ไม่ตรวจ', 'bg-white text-slate-600 ring-slate-200', 'bg-slate-600 text-white ring-slate-600'], ['neg', '✅ ปกติ', 'bg-white text-emerald-700 ring-emerald-200', 'bg-emerald-600 text-white ring-emerald-600'], ['pos', '⚠️ ผิดปกติ', 'bg-white text-red-700 ring-red-200', 'bg-red-600 text-white ring-red-600']];
  return (
    <div className={`rounded-2xl border p-3 ${locked ? 'bg-slate-50 opacity-70' : value === 'pos' ? 'border-red-300 bg-red-50' : value === 'neg' ? 'border-emerald-300 bg-emerald-50' : 'bg-white'}`}>
      <div className="mb-2 flex flex-wrap items-baseline gap-2"><b className="text-base">{title}</b><span className="font-mono text-xs text-slate-500">{code}</span>{locked && <Badge className="bg-slate-200 text-slate-700">เคยตรวจแล้วใน JHCIS</Badge>}</div>
      <div className="grid grid-cols-3 gap-2">{o.map(([v, t, c, a]) => <button key={v || 'none'} type="button" disabled={locked} aria-pressed={value === v} onClick={() => onChange(v)} className={`rounded-xl px-2 py-3 text-sm font-bold ring-1 transition ${value === v ? a : c}`}>{t}</button>)}</div>
      <div className="mt-2 text-xs text-slate-600">ผลแล็บที่ลง JHCIS: <b className={value === 'pos' ? 'text-red-700' : ''}>{value === 'pos' ? '1.0' : value === 'neg' ? '0.0' : '—'}</b>{value === 'pos' && ' · ผิดปกติ: ต้องส่งตรวจยืนยัน/ติดตามต่อ'}</div>
    </div>
  );
}


// ป๊อปอัพแจ้งเตือน: เคยคัดกรองแล้ว ไม่อนุญาตให้บันทึกซ้ำ (เบิกเคลม สปสช. ได้ต่อคนต่อสิทธิ์ครั้งเดียว)
function DupNotice({ info, onClose }) {
  const where = (k) => (k === 'jh' ? 'ในระบบ JHCIS' : 'ในแอปนี้ (รอนำเข้า JHCIS)');
  const line = (t, k, d) => k ? <li key={t}>ตรวจ <b>{t}</b> เมื่อวันที่ <b className="text-red-700">{d ? fmtDate(d) : 'ไม่ทราบวันที่'}</b> <span className="text-xs text-slate-500">({where(k)})</span></li> : null;
  const both = info.b && info.c;
  return (
    <Modal title="⚠️ เคยให้บริการคัดกรองไปแล้ว" onClose={onClose} footer={<button className="btn btn-primary w-full" onClick={onClose}>รับทราบ</button>}>
      <div className="space-y-3 text-sm">
        <p><b>{info.name || 'ผู้รับบริการรายนี้'}</b> เคยได้รับบริการคัดกรองไวรัสตับอักเสบไปแล้ว</p>
        <ul className="ml-5 list-disc space-y-1">{line('ไวรัสตับอักเสบ บี (HBsAg)', info.b, info.dB)}{line('ไวรัสตับอักเสบ ซี (Anti-HCV)', info.c, info.dC)}</ul>
        <p className="rounded-xl bg-red-50 p-3 text-red-800 ring-1 ring-red-200">🚫 ระบบ<b>ไม่อนุญาตให้บันทึกซ้ำ</b> เนื่องจากบริการนี้สามารถเบิกเคลมจาก สปสช. ได้<b>ต่อคนต่อสิทธิ์ เพียงครั้งเดียวเท่านั้น</b></p>
        {!both && <p className="text-slate-600">รายการที่ยังไม่เคยตรวจ ยังบันทึกได้ตามปกติ (ช่องที่ตรวจแล้วจะถูกล็อก)</p>}
      </div>
    </Modal>
  );
}

function HepForm({ villages, init, rows, onClose, onSaved, onDup }) {
  const { profile } = useAuth();
  const [f, setF] = useState({ ...EMPTY(), ...(init || {}) }); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const set = (k, v) => setF((p) => ({ ...p, [k]: v }));
  const randomize = () => setF((p) => ({ ...p, ...randomVitals(p.last), ...normalExtra() }));
  useEffect(() => { setF((p) => (p.weight || p.sbp1 ? p : { ...p, ...randomVitals(p.last), ...normalExtra() })); }, []); // เติมค่าปกติอัตโนมัติจากผลมารับบริการล่าสุด
  const age = ageFromBirth(f.birthDate, f.screenDate ? new Date(f.screenDate) : new Date()); const bmi = calcBmi(f.weight, f.height);
  useEffect(() => { // พิมพ์/กรอกเลขบัตรครบ 13 หลัก → ตรวจประวัติใน JHCIS/แอป ทันที
    const cid = f.cid.replace(/\D/g, ''); if (cid.length !== 13 || !validCid(cid)) return undefined; let live = true;
    hepTargetStatus({ cid }).then((r) => { const x = r?.found; if (!live || !x || !(x.b || x.c)) return; onDup({ ...x, name: x.name || f.name });
      setF((p) => (p.cid.replace(/\D/g, '') !== cid ? p : { ...p, lockB: p.lockB || !!x.b, lockC: p.lockC || !!x.c, hbsag: x.b ? '' : p.hbsag, hcv: x.c ? '' : p.hcv })); }).catch(() => {});
    return () => { live = false; };
  }, [f.cid]); // eslint-disable-line react-hooks/exhaustive-deps
  const outside = f.birthDate && f.birthDate >= '1992-01-01';
  const save = async () => {
    const cid = f.cid.replace(/\D/g, '');
    if (!validCid(cid)) return setErr('เลขบัตรประชาชนไม่ถูกต้อง');
    if (!f.name.trim()) return setErr('กรอกชื่อ - สกุล');
    if (!f.villageNo) return setErr('เลือกหมู่บ้าน');
    if (!f.hbsag && !f.hcv) return setErr('กดผลตรวจอย่างน้อย 1 รายการ (บี หรือ ซี)');
    if (!(Number(f.weight) > 0 && Number(f.height) > 0 && Number(f.sbp1) > 0 && Number(f.dbp1) > 0)) return setErr('กรอกน้ำหนัก ส่วนสูง และความดันโลหิต (หรือกด “สุ่มค่าปกติ”)');
    const dupB = f.hbsag && (rows || []).find((r) => r.cid === cid && (r.hbsag === 'neg' || r.hbsag === 'pos')); const dupC = f.hcv && (rows || []).find((r) => r.cid === cid && (r.hcv === 'neg' || r.hcv === 'pos'));
    if (f.lockB && f.lockC) { onDup({ name: f.name, b: 'x', c: 'x' }); return setErr('รายนี้ตรวจ บี และ ซี ไปแล้วทั้งคู่ — ไม่อนุญาตให้บันทึกซ้ำ'); }
    if (dupB || dupC) { onDup({ name: f.name, b: dupB ? 'app' : '', c: dupC ? 'app' : '', dB: dupB?.screenDate, dC: dupC?.screenDate }); }
    if (dupB || dupC) return setErr(`รายนี้มีผล ${dupB ? 'บี' : ''}${dupB && dupC ? ' และ ' : ''}${dupC ? 'ซี' : ''} บันทึกไว้แล้ว (ตรวจครั้งเดียวตลอดชีวิต) — เอาปุ่มนั้นออกเป็น “ไม่ตรวจ”`);
    setBusy(true); setErr('');
    try {
      const chk = (await hepTargetStatus({ cid }).catch(() => null))?.found; // ตรวจซ้ำกับ JHCIS อีกรอบก่อนบันทึก
      if (chk && ((f.hbsag && chk.b) || (f.hcv && chk.c))) { onDup({ ...chk, name: chk.name || f.name }); setBusy(false); return setErr('มีผลตรวจรายการนี้ที่เคยบันทึกไว้แล้ว — ไม่อนุญาตให้บันทึกซ้ำ'); }
      const { last: _l, lockB: _b, lockC: _c, ...rest } = f; const ph = String(f.phone || '').replace(/\D/g, '');
      const data = { ...rest, cid, name: f.name.trim(), age, bmi, program: 'hep', jhcis: 'pending', screenedBy: profile?.name || profile?.email || '', createdAt: serverTimestamp(), phone: ph,
        authen: { status: 'requested', auto: true, phone: ph, requestedBy: profile?.name || profile?.email || '', requestedAt: serverTimestamp() } };
      const r = await addDoc(collection(db, 'ncdScreenings'), data);
      await writeAudit({ action: 'create', module: 'hep-screening', docId: r.id, label: data.name });
      onSaved();
    } catch (e) { setErr(e.message || 'บันทึกไม่สำเร็จ'); } finally { setBusy(false); }
  };
  const inp = 'input w-full';
  return (
    <Modal wide title="🧪 บันทึกผลคัดกรองไวรัสตับอักเสบ บี / ซี" onClose={onClose}
      footer={<div className="space-y-2">{err && <div role="alert" className="rounded-lg bg-red-50 p-2 text-sm text-red-700">{err}</div>}<button className="btn btn-primary w-full" onClick={save} disabled={busy}>{busy ? 'กำลังบันทึก…' : 'บันทึก (ขอเปิดสิทธิ์ Authen + เข้าคิว JHCIS)'}</button></div>}>
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="เลขบัตรประชาชน *"><input className={inp} inputMode="numeric" maxLength={13} value={f.cid} onChange={(e) => set('cid', e.target.value.replace(/\D/g, ''))} /></Field>
          <Field label="ชื่อ - สกุล *"><input className={inp} value={f.name} onChange={(e) => set('name', e.target.value)} autoComplete="off" /></Field>
          <Field label="วันเดือนปีเกิด" hint={age != null ? `อายุ ${age} ปี${outside ? ' · เกิดหลัง พ.ศ. 2535 (นอกกลุ่มเป้าหมายหลัก)' : ''}` : ''}><ThaiDateInput value={f.birthDate} onChange={(v) => set('birthDate', v)} /></Field>
          <Field label="วันที่ตรวจ *"><ThaiDateInput value={f.screenDate} onChange={(v) => set('screenDate', v)} /></Field>
          <Field label="หมู่บ้าน *"><select className={inp} value={f.villageNo} onChange={(e) => set('villageNo', e.target.value)}><option value="">— เลือก —</option>{(villages || []).map((v) => <option key={v.no} value={v.no}>หมู่ {v.no} {v.name}</option>)}</select></Field>
          <Field label="สถานที่ให้บริการ"><select className={inp} value={f.screenPlace} onChange={(e) => set('screenPlace', e.target.value)}><option value="community">ในชุมชน/นอกสถานบริการ</option><option value="unit">ในสถานบริการ</option></select></Field>
        </div>
        <fieldset className="rounded-xl border p-3"><legend className="px-1 text-sm font-semibold">🧪 ผลตรวจ (กดปุ่มเดียว ระบบเติมผลแล็บให้)</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <ResPick title="ไวรัสตับอักเสบ บี (HBsAg)" code="SE1100 · ค่าบริการ 36318" value={f.hbsag} locked={f.lockB} onChange={(v) => set('hbsag', v)} />
            <ResPick title="ไวรัสตับอักเสบ ซี (Anti-HCV)" code="SE1400 · ค่าบริการ 36331" value={f.hcv} locked={f.lockC} onChange={(v) => set('hcv', v)} />
          </div>
          <div className="mt-2 flex flex-wrap gap-2"><button type="button" className={`${BTN_O} !py-1.5 text-xs`} onClick={() => setF((p) => ({ ...p, hbsag: p.lockB ? p.hbsag : 'neg', hcv: p.lockC ? p.hcv : 'neg' }))}>✅ ปกติทั้ง บี และ ซี</button></div>
        </fieldset>
        <fieldset className="rounded-xl border p-3"><legend className="px-1 text-sm font-semibold">ติดต่อ / เปิดสิทธิ์ Authen</legend>
          <Field label="เบอร์โทรผู้รับบริการ/ญาติ" hint="ใช้ตอนเปิดสิทธิ์ Authen อัตโนมัติผ่าน QM smart (ถ้าไม่กรอก ใช้เบอร์เดิมในทะเบียน JHCIS/QM หรือเบอร์เริ่มต้น)"><input className={inp} inputMode="tel" maxLength={12} value={f.phone} onChange={(e) => set('phone', e.target.value.replace(/[^\d-]/g, ''))} /></Field>
        </fieldset>
        <fieldset className="rounded-xl border p-3"><legend className="px-1 text-sm font-semibold">วัดร่างกาย</legend>
          <div className="mb-3 flex flex-wrap items-center gap-2 rounded-lg bg-emerald-50 p-2 text-xs text-emerald-900 ring-1 ring-emerald-200"><span className="flex-1">{hasLast(f.last) ? 'เติมค่าปกติอัตโนมัติจากผลมารับบริการล่าสุดใน JHCIS แล้ว' : 'ไม่พบผลวัดล่าสุดใน JHCIS — ระบบสุ่มเฉพาะค่าที่ไม่ต้องใช้ผลเดิม (ชีพจร/ความดัน) กรอกน้ำหนัก ส่วนสูง เอง'} · แก้ไขได้</span><button type="button" className={`${BTN_O} !py-1 text-xs`} onClick={randomize}>🎲 สุ่มค่าปกติใหม่</button></div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Field label="น้ำหนัก (กก.) *"><input className={inp} inputMode="decimal" value={f.weight} onChange={(e) => set('weight', e.target.value)} /></Field>
            <Field label="ส่วนสูง (ซม.) *" hint={bmi ? `BMI ${bmi}` : ''}><input className={inp} inputMode="decimal" value={f.height} onChange={(e) => set('height', e.target.value)} /></Field>
            <Field label="รอบเอว (ซม.)"><input className={inp} inputMode="decimal" value={f.waist} onChange={(e) => set('waist', e.target.value)} /></Field>
            <Field label="อุณหภูมิ (°C)"><input className={inp} inputMode="decimal" value={f.temp} onChange={(e) => set('temp', e.target.value)} /></Field>
            <Field label="ความดันบน *"><input className={inp} inputMode="numeric" value={f.sbp1} onChange={(e) => set('sbp1', e.target.value)} /></Field>
            <Field label="ความดันล่าง *"><input className={inp} inputMode="numeric" value={f.dbp1} onChange={(e) => set('dbp1', e.target.value)} /></Field>
            <Field label="ชีพจร"><input className={inp} inputMode="numeric" value={f.pulse} onChange={(e) => set('pulse', e.target.value)} /></Field>
            <Field label="หายใจ (ครั้ง/นาที)"><input className={inp} inputMode="numeric" value={f.resp} onChange={(e) => set('resp', e.target.value)} /></Field>
          </div>
        </fieldset>
        <p className="rounded-lg bg-amber-50 p-2 text-xs text-amber-900 ring-1 ring-amber-200">ที่ลง JHCIS อัตโนมัติ: วิสิตใหม่ · วินิจฉัย Z11.5 (ตามยาชุด 113) · ค่าบริการ 36318 (บี) / 36331 (ซี) เฉพาะรายการที่กดผล · แล็บ Serology SE1100-HBsAg / SE1400-HCV-Ab (ปกติ 0.0 ผิดปกติ 1.0) · อาการสำคัญ/อาการร่วม/สุขศึกษาตามตัวอย่างที่กำหนด</p>
      </div>
    </Modal>
  );
}

function useStatus() {
  const [st, setSt] = useState(null); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const load = useCallback(async (v) => { setBusy(true); setErr(''); try { setSt(await hepTargetStatus(v ? { v } : {})); } catch (e) { setErr(e.message); } finally { setBusy(false); } }, []);
  useEffect(() => { load(''); }, [load]);
  return { st, err, busy, load };
}

function Overview({ st, err, busy, load, villages, goRecord, rows }) {
  const [vl, setVl] = useState(null);
  const vName = (no) => (villages || []).find((x) => x.no === String(no))?.name || '';
  const vrows = st ? Object.entries(st.villages).sort((a, b) => Number(a[0]) - Number(b[0])) : [];
  const S = vrows.reduce((a, [, c]) => ({ t: a.t + c.total, b: a.b + c.bJh + c.bApp, c: a.c + c.cJh + c.cApp, both: a.both + c.both }), { t: 0, b: 0, c: 0, both: 0 });
  const pct = S.t ? Math.round((S.both / S.t) * 100) : 0; const abn = (rows || []).filter((r) => r.hbsag === 'pos' || r.hcv === 'pos').length;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <button className={BTN_O} onClick={() => load('')} disabled={busy}><RefreshCw className={`h-4 w-4 ${busy ? 'animate-spin' : ''}`} /> รีเฟรช</button>
        {st?.asOf && <span className="text-xs text-slate-500">รายชื่อจาก JHCIS ณ {st.asOf} · เกิดก่อน พ.ศ. 2535 · ตรวจครั้งเดียวตลอดชีวิต</span>}
      </div>
      {err && <div role="alert" className="rounded-lg bg-red-50 p-2 text-sm text-red-700">{err}</div>}
      {!st ? <Spinner /> : !vrows.length ? <EmptyState title="ยังไม่มีรายชื่อกลุ่มเป้าหมาย" hint="ให้เครื่อง JHCIS รัน hep-targets.bat เพื่อส่งรายชื่อผู้เกิดก่อน พ.ศ. 2535 รายหมู่บ้าน" /> : (<>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {[['เป้าหมายทั้งหมด', S.t, '🎯', 'from-amber-50 to-orange-50 border-amber-200 text-amber-700'], ['ตรวจ บี แล้ว', S.b, '🧪', 'from-sky-50 to-cyan-50 border-sky-200 text-sky-700'], ['ตรวจ ซี แล้ว', S.c, '🧫', 'from-violet-50 to-fuchsia-50 border-violet-200 text-violet-700'], ['ครบทั้งคู่', `${S.both} (${pct}%)`, '✅', 'from-emerald-50 to-teal-50 border-emerald-200 text-emerald-700'], ['ผลผิดปกติ (แอป)', abn, '⚠️', 'from-rose-50 to-pink-50 border-rose-200 text-rose-700']].map(([t, n, e, c]) => (
            <div key={t} className={`relative overflow-hidden rounded-2xl border bg-gradient-to-br ${c} px-4 py-3 text-center shadow-sm backdrop-blur`}><div className="pointer-events-none absolute -right-5 -top-5 h-16 w-16 rounded-full bg-white/60" /><div className="text-xl">{e}</div><div className="text-2xl font-bold tabular-nums">{n}</div><div className="text-xs font-medium text-slate-500">{t}</div></div>))}
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {vrows.map(([no, c]) => { const b = c.bJh + c.bApp; const cc = c.cJh + c.cApp; const p = c.total ? Math.round((c.both / c.total) * 100) : 0; const T = VTONE[(Math.max(1, Number(no)) - 1) % VTONE.length]; const rem = c.total - c.both; return (
            <div key={no} className={`overflow-hidden rounded-2xl border bg-white shadow-sm ${T.border} transition hover:-translate-y-0.5 hover:shadow-md`}>
              <div className={`flex items-center gap-3 bg-gradient-to-r ${T.head} px-3 py-2`}>
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white text-2xl shadow-sm ring-1 ring-black/5">{T.emoji}</span>
                <div className="min-w-0 flex-1"><div className={`text-xs font-semibold ${T.sub}`}>หมู่ที่ {no}</div><div className={`truncate text-base font-bold leading-tight ${T.txt}`}>{vName(no) || `หมู่ ${no}`}</div></div>
                <div className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-white/80"><Ring pct={p} stroke={T.stroke} txt={T.txt} /></div>
              </div>
              <div className="space-y-2 p-3">
                <div className="grid grid-cols-3 gap-1.5 text-center">
                  <div className={`rounded-xl py-1.5 ${T.soft}`}><div className={`text-[11px] font-semibold ${T.txt}`}>🎯 เป้าหมาย</div><div className={`text-xl font-bold tabular-nums ${T.txt}`}>{c.total}</div></div>
                  <div className="rounded-xl bg-emerald-50 py-1.5 text-emerald-700"><div className="text-[11px] font-semibold">✅ ตรวจครบ</div><div className="text-xl font-bold tabular-nums">{c.both}</div></div>
                  <div className="rounded-xl bg-amber-50 py-1.5 text-amber-700"><div className="text-[11px] font-semibold">⏳ ยังไม่ครบ</div><div className="text-xl font-bold tabular-nums">{rem}</div></div>
                </div>
                <div className="space-y-1.5 rounded-xl bg-slate-50 p-2">
                  <MiniBar label="🧪 HBsAg (บี)" n={b} t={c.total} color="bg-sky-400" /><MiniBar label="🧫 Anti-HCV (ซี)" n={cc} t={c.total} color="bg-violet-400" />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button className="rounded-xl bg-white px-2 py-1.5 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200 transition hover:bg-emerald-50" onClick={() => setVl({ no, tab: 'done' })}>✅ ตรวจครบ ({c.both})</button>
                  <button className="rounded-xl bg-white px-2 py-1.5 text-xs font-semibold text-amber-700 ring-1 ring-amber-200 transition hover:bg-amber-50" onClick={() => setVl({ no, tab: 'rem' })}>⏳ ยังไม่ครบ ({rem})</button>
                </div>
                <button className={`w-full rounded-xl ${T.btn} px-3 py-2 text-xs font-bold transition`} onClick={() => goRecord(no)}>📋 ดูรายชื่อ / บันทึก หมู่ {no}</button>
              </div>
            </div>); })}
        </div>
      </>)}
      {vl && <HepVillageList no={vl.no} name={vName(vl.no)} initTab={vl.tab} onClose={() => setVl(null)} />}
    </div>
  );
}

function RecordTab({ st, load, villages, v, setV, onPick, onManual }) {
  const [sub, setSub] = useState('todo'); const [q, setQ] = useState('');
  const vs = Object.keys(st?.villages || {}).sort((a, b) => Number(a) - Number(b));
  const vName = (no) => (villages || []).find((x) => x.no === String(no))?.name || '';
  useEffect(() => { if (v) load(v); /* eslint-disable-next-line */ }, [v]);
  const all = st?.people || []; const todo = all.filter((p) => !(p.b && p.c)); const done = all.filter((p) => p.b && p.c);
  const shown = useMemo(() => { const base = sub === 'todo' ? todo : done; const t = q.trim(); if (!t) return base; const dg = t.replace(/\D/g, ''); if (/^\d/.test(t)) return base.filter((p) => String(p.hno || '').includes(t) || (dg.length >= 4 && String(p.cid || '').includes(dg))); return searchPeople(base, t, (p) => p.name, 80); }, [all, sub, q]); // eslint-disable-line
  const exportList = () => exportXlsx(all.map((p, i) => ({ 'ลำดับ': i + 1, 'ชื่อ-สกุล': p.name, 'อายุ': ageOf(p.birth), 'บ้านเลขที่': p.hno, 'เลขบัตร (ปิดบัง)': p.mask, 'HBsAg (บี)': p.b ? 'ตรวจแล้ว' : 'ยังไม่ตรวจ', 'Anti-HCV (ซี)': p.c ? 'ตรวจแล้ว' : 'ยังไม่ตรวจ' })), `หมู่${v}`, `ไวรัสตับอักเสบ_หมู่${v}_${vName(v)}`);
  const chip = (ok, t) => <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${ok === 'jh' ? 'bg-emerald-100 text-emerald-800' : ok === 'app' ? 'bg-sky-100 text-sky-800' : 'bg-rose-100 text-rose-700'}`}>{t} {ok ? '✓' : '✗'}</span>;
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2" role="group" aria-label="เลือกหมู่บ้าน">
        {vs.map((no) => { const c = st.villages[no]; return <button key={no} aria-pressed={v === no} onClick={() => { setV(no); setQ(''); }} className={`rounded-full px-3 py-1.5 text-sm font-semibold ring-1 transition ${v === no ? 'bg-orange-500 text-white ring-orange-500' : 'bg-white text-slate-700 ring-slate-200 hover:bg-orange-50'}`}>หมู่ {no}<span className="ml-1 text-xs opacity-80">{c.total - c.both}/{c.total}</span></button>; })}
      </div>
      {!v ? <div className="rounded-2xl bg-amber-50 p-6 text-center text-sm text-amber-900">👆 เลือกหมู่บ้านด้านบนเพื่อดูรายชื่อ — ตัวเลขคือ ยังไม่ครบ/เป้าหมาย</div> : (
        <div className="space-y-3 rounded-2xl bg-white p-3 shadow-sm ring-1 ring-orange-100">
          <div className="flex flex-wrap items-center gap-2"><b className="text-slate-800">🏡 หมู่ {v} {vName(v)}</b>
            <button className={`${BTN_O} ml-auto !py-1.5 text-xs`} onClick={exportList} disabled={!all.length}><FileSpreadsheet className="h-4 w-4" /> ส่งออก Excel</button>
            <button className={`${BTN_O} !py-1.5 text-xs`} onClick={onManual}><Plus className="h-4 w-4" /> นอกรายชื่อ (กรอกเอง)</button></div>
          <div className="flex gap-2" role="tablist">
            {[['todo', `⏳ ยังไม่ครบ (${todo.length})`], ['done', `✅ ตรวจครบ (${done.length})`]].map(([k, t]) => <button key={k} role="tab" aria-selected={sub === k} onClick={() => setSub(k)} className={`flex-1 rounded-xl px-3 py-2 text-sm font-semibold ${sub === k ? (k === 'todo' ? 'bg-orange-500 text-white' : 'bg-emerald-500 text-white') : 'bg-slate-100 text-slate-600'}`}>{t}</button>)}
          </div>
          <input className="input w-full" placeholder="ค้นหาชื่อ-สกุล หรือบ้านเลขที่" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" aria-label="ค้นหารายชื่อ" />
          {!st?.people ? <Spinner /> : !shown.length ? <div className="rounded-xl bg-slate-50 p-4 text-center text-sm text-slate-500">{all.length ? 'ไม่พบรายชื่อตามเงื่อนไข' : 'ยังไม่มีรายชื่อของหมู่นี้'}</div> : (
            <ul className="divide-y">{shown.slice(0, 200).map((p) => (
              <li key={p.id}>
                <button type="button" onClick={() => onPick(p)} className="flex w-full items-center gap-3 py-2.5 text-left active:bg-amber-50">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-amber-100 text-lg">{p.b && p.c ? '✅' : '🧑'}</span>
                  <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{p.name}</span><span className="block text-xs text-slate-500">อายุ {ageOf(p.birth)} ปี · บ้านเลขที่ {p.hno || '-'} · {p.mask || 'ไม่มีเลขบัตร'}</span></span>
                  <span className="flex flex-col items-end gap-1">{chip(p.b, 'บี')}{chip(p.c, 'ซี')}</span>
                  {!(p.b && p.c) && <span className="rounded-lg bg-orange-500 px-2.5 py-1 text-xs font-semibold text-white">บันทึก</span>}
                </button></li>))}</ul>)}
          {shown.length > 200 && <div className="text-center text-xs text-slate-500">แสดง 200 รายแรก — พิมพ์ชื่อเพื่อกรอง</div>}
        </div>)}
    </div>
  );
}

const TB = ({ n, cls, onClick, children }) => <button type="button" onClick={onClick} className={`inline-flex items-center gap-2 whitespace-nowrap rounded-xl bg-gradient-to-br ${cls} px-4 py-2.5 text-sm font-bold shadow-md transition hover:-translate-y-0.5 hover:shadow-lg`}>{n && <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-white text-xs font-extrabold text-slate-800 shadow ring-1 ring-black/10">{n}</span>}{children}</button>;
const Grp = ({ title, c, children }) => <div className={`min-w-[15rem] max-w-full rounded-2xl bg-white p-3 shadow-sm ring-1 ${c[0]}`}><div className={`mb-2 flex items-center gap-2 text-sm font-extrabold ${c[1]}`}><span className={`h-4 w-1.5 rounded-full ${c[2]}`} />{title}</div><div className="flex flex-col items-stretch gap-2 [&>*]:w-full [&_a.btn]:w-full [&_a.btn]:justify-start [&>button]:justify-start">{children}</div></div>;

export default function HepScreening() {
  const villages = useVillages(); const { st, err, busy, load } = useStatus();
  const [rows, setRows] = useState(null); const [form, setForm] = useState(null); const [del, setDel] = useState(null); const [q, setQ] = useState(''); const [tab, setTab] = useState('overview'); const [v, setV] = useState(''); const [m, setM] = useState(''); const [dup, setDup] = useState(null);
  const authenWait = (rows || []).filter((r) => r.authen?.status === 'requested').length; const pendingJh = (rows || []).filter((r) => r.jhcis !== 'done').length;
  useEffect(() => onSnapshot(collection(db, 'ncdScreenings'), (s) => setRows(s.docs.map((d) => ({ id: d.id, ...d.data() })).filter((r) => r.program === 'hep').sort((a, b) => String(b.screenDate).localeCompare(String(a.screenDate)))), () => setRows([])), []);
  const list = useMemo(() => { const t = q.trim(); if (!t) return rows || []; if (/^\d/.test(t)) return (rows || []).filter((r) => String(r.cid || '').includes(t.replace(/\D/g, ''))); return searchPeople(rows || [], t, (r) => r.name, 200); }, [rows, q]);
  const pick = (p) => { if (p.b || p.c) setDup({ name: p.name, b: p.b, c: p.c, dB: p.dB, dC: p.dC }); if (p.b && p.c) return; setForm({ cid: p.cid || '', name: p.name, birthDate: p.birth || '', villageNo: v, houseNo: p.hno || '', last: p.last || '', phone: p.phone || '', lockB: !!p.b, lockC: !!p.c }); };
  const goRecord = (no) => { setV(no); setTab('record'); };
  const TABS = [['overview', '🧪 ภาพรวมรายหมู่บ้าน'], ['record', '📝 บันทึกผล'], ['records', `📋 รายการที่บันทึก / คิว JHCIS${rows ? ` (${rows.length})` : ''}`]];
  const chipR = (x, t) => x ? <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${x === 'pos' ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-800'}`}>{t} {resTxt(x)}</span> : null;
  return (
    <div className="space-y-4">
      <PageHeader icon={DatabaseZap} emoji="🧪" tone="from-amber-500 via-orange-500 to-red-500" title="คัดกรองไวรัสตับอักเสบ บี และ ซี" subtitle="HBsAg · Anti-HCV · ผู้เกิดก่อน พ.ศ. 2535 (ตรวจครั้งเดียวตลอดชีวิต) · กดผลปกติ/ผิดปกติ → นำเข้า JHCIS อัตโนมัติ" />
      <div className="space-y-2">
        <p className="text-xs text-slate-500">ลำดับการใช้งานประจำวัน: กดปุ่มตามหมายเลข ① → ⑥</p>
        <div className="flex flex-wrap items-start gap-3">
          <Grp title="เตรียมก่อนเริ่มงาน" c={['ring-sky-200', 'text-sky-800', 'bg-sky-500']}>
            <WatchStarter num="①" className="!rounded-xl !px-4 !py-2.5 !text-sm !font-bold whitespace-nowrap" />
            <QmLoginButton className="!rounded-xl !px-4 !py-2.5 !text-sm !font-bold whitespace-nowrap" />
          </Grp>
          <Grp title="บันทึกผลคัดกรอง" c={['ring-orange-200', 'text-orange-800', 'bg-orange-500']}>
            <TB n="②" cls="from-amber-400 to-orange-500 text-white" onClick={() => setForm({})}><Plus className="h-5 w-5" /> บันทึกรายใหม่ (นอกรายชื่อ)</TB>
            <TB n="③" cls="bg-white !text-slate-700 ring-1 ring-slate-200" onClick={() => setTab('record')}><Plus className="h-4 w-4" /> เลือกจากรายชื่อรายหมู่บ้าน</TB>
          </Grp>
          <Grp title="หลังคัดกรอง → ส่งเข้า JHCIS" c={['ring-violet-200', 'text-violet-800', 'bg-violet-500']}>
            <TB n="④" cls="from-sky-500 to-blue-600 text-white" onClick={() => setM('authen')}><KeyRound className="h-5 w-5" /> คิวเปิดสิทธิ์ Authen{authenWait ? ` (${authenWait})` : ''}</TB>
            <TB n="⑤" cls="from-violet-500 to-purple-600 text-white" onClick={() => setM('jhcis')}><DatabaseZap className="h-5 w-5" /> นำเข้า JHCIS{pendingJh ? ` (${pendingJh})` : ''}</TB>
          </Grp>
          <Grp title="รายงาน" c={['ring-emerald-200', 'text-emerald-800', 'bg-emerald-500']}>
            <TB n="⑥" cls="from-emerald-400 to-teal-500 text-white" onClick={() => setM('report')}><FileSpreadsheet className="h-5 w-5" /> รายงาน (วัน/หมู่บ้าน/ผิดปกติ/Excel/PDF)</TB>
            <TB n="" cls="bg-white !text-slate-700 ring-1 ring-emerald-200" onClick={() => setM('register')}><Printer className="h-5 w-5" /> พิมพ์แบบฟอร์มลงชื่อ (รายชื่อ/เปล่า)</TB>
          </Grp>
        </div>
      </div>
      <div role="tablist" className="flex flex-wrap gap-2">
        {TABS.map(([k, t]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`rounded-full px-4 py-2 text-sm font-semibold shadow-sm transition ${tab === k ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-white' : 'bg-white text-slate-700 ring-1 ring-orange-100 hover:bg-orange-50'}`}>{t}</button>)}
      </div>
      {tab === 'overview' && <Overview st={st} err={err} busy={busy} load={load} villages={villages} goRecord={goRecord} rows={rows} />}
      {tab === 'record' && <RecordTab st={st} load={load} villages={villages} v={v} setV={setV} onPick={pick} onManual={() => setForm({ villageNo: v })} />}
      {tab === 'records' && (<>
        <div className="flex flex-wrap items-center gap-2">
          <button className={BTN_P} onClick={() => setForm({})}><Plus className="h-4 w-4" /> บันทึกรายใหม่</button>
          <button className={BTN_O} onClick={() => setM('jhcis')}><DatabaseZap className="h-4 w-4" /> นำเข้า JHCIS ({pendingJh})</button>
          <div className="relative ml-auto w-full sm:w-64"><input className="input w-full" placeholder="ค้นหาชื่อ/เลขบัตร" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" /></div>
        </div>
        {rows === null ? <Spinner /> : !list.length ? <EmptyState title="ยังไม่มีรายการ" hint="ไปแท็บ “บันทึกผล” เลือกรายชื่อ แล้วกดผลปกติ/ผิดปกติ" /> : (
          <div className="space-y-2">{list.map((r) => { const [t, c] = ST[r.jhcis] || ST.pending; return (
            <div key={r.id} className="flex flex-wrap items-center gap-2 rounded-2xl bg-white p-3 text-sm shadow-sm ring-1 ring-orange-100">
              <b>{r.name}</b><span className="text-slate-500">อายุ {r.age ?? ''} ปี · หมู่ {r.villageNo} · {fmtDate(r.screenDate)}</span>
              {chipR(r.hbsag, 'บี')}{chipR(r.hcv, 'ซี')}
              <Badge className={c}>{t}</Badge>{r.authen?.status && <Badge className={r.authen.status === 'opened' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}>{r.authen.status === 'opened' ? 'เปิดสิทธิ์แล้ว' : r.authen.status === 'requested' ? 'รอเปิดสิทธิ์' : 'ยกเลิก Authen'}</Badge>}
              {r.jhcis === 'done' && r.jhcisVisitno && <span className="text-xs text-slate-500">visitno {r.jhcisVisitno}</span>}
              {r.jhcisError && <span className="w-full text-xs text-red-700">{r.jhcisError}</span>}
              {r.jhcis !== 'done' && <button className="ml-auto text-red-600" aria-label="ลบ" onClick={() => setDel(r)}><Trash2 className="h-4 w-4" /></button>}
            </div>); })}</div>)}
      </>)}
      {m === 'authen' && <AuthenQueue rows={rows || []} onClose={() => setM('')} onImport={() => setM('jhcis')} />}
      {m === 'jhcis' && <JhcisModal forceScreener villages={villages} rows={rows || []} onClose={() => setM('')} onAuthen={() => setM('authen')} />}
      {m === 'register' && <HepRegister villages={villages} onClose={() => setM('')} />}
      {m === 'report' && <HepReport rows={rows || []} villages={villages} initDay onClose={() => setM('')} />}
      {form && <HepForm villages={villages} init={form} rows={rows} onDup={setDup} onClose={() => setForm(null)} onSaved={() => { setForm(null); load(v); }} />}
      {dup && <DupNotice info={dup} onClose={() => setDup(null)} />}
      {del && <ConfirmDialog message={`${del.name} — ลบแล้วกู้คืนไม่ได้`} onCancel={() => setDel(null)} onConfirm={async () => { await deleteDoc(doc(db, 'ncdScreenings', del.id)); await writeAudit({ action: 'delete', module: 'hep-screening', label: del.name }); setDel(null); load(v); }} />}
    </div>
  );
}
