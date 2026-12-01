// โครงการแก้ไขใสไม่ซีด: จ่ายยาเสริมธาตุเหล็ก+โฟลิก หญิง 13–45 ปี (80 บาท/ปี) + คัดกรอง NCD
// บันทึกในคอลเลกชัน ncdScreenings (program='iron') → เจ้าหน้าที่ "ส่งเข้าคิว" → เครื่อง JHCIS รัน iron-writeback เขียนเป็นวิสิตใหม่ (ปิดสิทธิเองใน JHCIS)
import { useEffect, useMemo, useState } from 'react';
import { addDoc, collection, deleteDoc, doc, onSnapshot, serverTimestamp, updateDoc, writeBatch } from 'firebase/firestore';
import { DatabaseZap, Pill, Plus, Search, Trash2 } from 'lucide-react';
import { db } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { writeAudit } from '../lib/audit';
import { todayStr, fmtDate } from '../lib/thai';
import { ageFromBirth, calcBmi, validCid } from '../lib/ncdScreen';
import { PageHeader } from '../components/Logo';
import ThaiDateInput from '../components/ThaiDateInput';
import { Badge, ConfirmDialog, EmptyState, Modal, Spinner } from '../components/ui';
import { useVillages } from '../modules/outbreak/outbreakRefs';

const EMPTY = () => ({ cid: '', name: '', birthDate: '', villageNo: '', houseNo: '', screenDate: todayStr(), screenPlace: 'community', weight: '', height: '', waist: '', sbp1: '', dbp1: '', pulse: '', glucose: '', fasting: false,
  smokeStatus: 'never', alcoholFreq: 'none', q2a: false, q2b: false, q3: false, breastNormal: true, mentalNormal: true, pesticideNormal: true, ferrousQty: 52, folicQty: 52, note: '' });
const ST = { pending: ['รอส่งเข้าคิว', 'bg-slate-100 text-slate-700'], queued: ['อยู่ในคิว JHCIS', 'bg-sky-100 text-sky-800'], done: ['บันทึกใน JHCIS แล้ว', 'bg-emerald-100 text-emerald-800'], error: ['มีข้อผิดพลาด', 'bg-red-100 text-red-800'] };

const Field = ({ label, children, hint }) => <label className="block text-sm"><span className="mb-1 block font-medium text-slate-700">{label}</span>{children}{hint && <span className="mt-0.5 block text-xs text-slate-500">{hint}</span>}</label>;
const Check = ({ label, checked, onChange }) => <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4" checked={!!checked} onChange={(e) => onChange(e.target.checked)} />{label}</label>;

function IronForm({ villages, onClose, onSaved }) {
  const { profile } = useAuth();
  const [f, setF] = useState(EMPTY()); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const set = (k, v) => setF((p) => ({ ...p, [k]: v }));
  const age = ageFromBirth(f.birthDate, f.screenDate ? new Date(f.screenDate) : new Date());
  const bmi = calcBmi(f.weight, f.height);
  const abnormal2q = f.q2a || f.q2b || f.q3;
  const save = async () => {
    const cid = f.cid.replace(/\D/g, '');
    if (!validCid(cid)) return setErr('เลขบัตรประชาชนไม่ถูกต้อง');
    if (!f.name.trim()) return setErr('กรอกชื่อ - สกุล');
    if (age == null || age < 13 || age > 45) return setErr('อายุต้องอยู่ในช่วง 13–45 ปี (กรอกวันเกิดให้ถูกต้อง)');
    if (!f.villageNo) return setErr('เลือกหมู่บ้าน');
    if (!(Number(f.weight) > 0 && Number(f.height) > 0 && Number(f.sbp1) > 0 && Number(f.dbp1) > 0)) return setErr('กรอกน้ำหนัก ส่วนสูง และความดันโลหิต');
    if (!(Number(f.ferrousQty) > 0 && Number(f.folicQty) > 0)) return setErr('จำนวนยาต้องมากกว่า 0');
    setBusy(true); setErr('');
    try {
      const data = { ...f, cid, name: f.name.trim(), sex: 'F', age, ageGroup: age <= 34 ? '15-34' : '35-59', bmi, program: 'iron', ferrousQty: Number(f.ferrousQty), folicQty: Number(f.folicQty),
        jhcis: 'pending', screenedBy: profile?.name || profile?.email || '', createdAt: serverTimestamp() };
      const r = await addDoc(collection(db, 'ncdScreenings'), data);
      await writeAudit({ action: 'create', module: 'iron-program', docId: r.id, label: data.name });
      onSaved();
    } catch (e) { setErr(e.message || 'บันทึกไม่สำเร็จ'); } finally { setBusy(false); }
  };
  const inp = 'input w-full';
  return (
    <Modal wide title="บันทึกโครงการยาเสริมธาตุเหล็ก (หญิง 13–45 ปี)" onClose={onClose}
      footer={<div className="space-y-2">{err && <div role="alert" className="rounded-lg bg-red-50 p-2 text-sm text-red-700">{err}</div>}<button className="btn btn-primary w-full" onClick={save} disabled={busy}>{busy ? 'กำลังบันทึก…' : 'บันทึก'}</button></div>}>
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="เลขบัตรประชาชน *"><input className={inp} inputMode="numeric" maxLength={13} value={f.cid} onChange={(e) => set('cid', e.target.value.replace(/\D/g, ''))} /></Field>
          <Field label="ชื่อ - สกุล *"><input className={inp} value={f.name} onChange={(e) => set('name', e.target.value)} autoComplete="off" /></Field>
          <Field label="วันเดือนปีเกิด *" hint={age != null ? `อายุ ${age} ปี${age < 13 || age > 45 ? ' (นอกเกณฑ์)' : ''}` : ''}><ThaiDateInput value={f.birthDate} onChange={(v) => set('birthDate', v)} /></Field>
          <Field label="วันที่ให้บริการ *"><ThaiDateInput value={f.screenDate} onChange={(v) => set('screenDate', v)} /></Field>
          <Field label="หมู่บ้าน *"><select className={inp} value={f.villageNo} onChange={(e) => set('villageNo', e.target.value)}><option value="">— เลือก —</option>{(villages || []).map((v) => <option key={v.no} value={v.no}>หมู่ {v.no} {v.name}</option>)}</select></Field>
          <Field label="สถานที่ให้บริการ"><select className={inp} value={f.screenPlace} onChange={(e) => set('screenPlace', e.target.value)}><option value="community">ในชุมชน/นอกสถานบริการ</option><option value="unit">ในสถานบริการ</option></select></Field>
        </div>
        <fieldset className="rounded-xl border p-3"><legend className="px-1 text-sm font-semibold">วัดร่างกาย</legend>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Field label="น้ำหนัก (กก.) *"><input className={inp} inputMode="decimal" value={f.weight} onChange={(e) => set('weight', e.target.value)} /></Field>
            <Field label="ส่วนสูง (ซม.) *" hint={bmi ? `BMI ${bmi}` : ''}><input className={inp} inputMode="decimal" value={f.height} onChange={(e) => set('height', e.target.value)} /></Field>
            <Field label="รอบเอว (ซม.)"><input className={inp} inputMode="decimal" value={f.waist} onChange={(e) => set('waist', e.target.value)} /></Field>
            <Field label="ชีพจร"><input className={inp} inputMode="numeric" value={f.pulse} onChange={(e) => set('pulse', e.target.value)} /></Field>
            <Field label="ความดันบน *"><input className={inp} inputMode="numeric" value={f.sbp1} onChange={(e) => set('sbp1', e.target.value)} /></Field>
            <Field label="ความดันล่าง *"><input className={inp} inputMode="numeric" value={f.dbp1} onChange={(e) => set('dbp1', e.target.value)} /></Field>
            <Field label="น้ำตาลปลายนิ้ว (DTX)"><input className={inp} inputMode="numeric" value={f.glucose} onChange={(e) => set('glucose', e.target.value)} /></Field>
            <div className="flex items-end pb-2"><Check label="อดอาหาร" checked={f.fasting} onChange={(v) => set('fasting', v)} /></div>
          </div>
        </fieldset>
        <fieldset className="rounded-xl border p-3"><legend className="px-1 text-sm font-semibold">พฤติกรรม / สุขภาพจิต / คัดกรอง</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="การสูบบุหรี่"><select className={inp} value={f.smokeStatus} onChange={(e) => set('smokeStatus', e.target.value)}><option value="never">ไม่เคยสูบ (1B52)</option><option value="former">เคยสูบ เลิกแล้ว (1B51)</option><option value="current">สูบอยู่ (ลงใน JHCIS เอง)</option></select></Field>
            <Field label="การดื่มแอลกอฮอล์"><select className={inp} value={f.alcoholFreq} onChange={(e) => set('alcoholFreq', e.target.value)}><option value="none">ไม่เคยดื่ม (1B600)</option><option value="former">เคยดื่ม เลิกแล้ว (1B601)</option><option value="sometimes">ดื่มบางครั้ง (ลงใน JHCIS เอง)</option><option value="regular">ดื่มประจำ (ลงใน JHCIS เอง)</option></select></Field>
          </div>
          <div className="mt-3 space-y-2">
            <div className="text-sm font-medium">2Q โรคซึมเศร้า (2 สัปดาห์ที่ผ่านมา)</div>
            <Check label="Q1 รู้สึกหดหู่ เศร้า ท้อแท้ สิ้นหวัง" checked={f.q2a} onChange={(v) => set('q2a', v)} />
            <Check label="Q2 รู้สึกเบื่อ ทำอะไรไม่เพลิดเพลินใจ" checked={f.q2b} onChange={(v) => set('q2b', v)} />
            <Check label="Q3 (1 เดือน) ทุกข์ใจจนไม่อยากมีชีวิตอยู่" checked={f.q3} onChange={(v) => set('q3', v)} />
            {abnormal2q && <div className="rounded-lg bg-amber-50 p-2 text-sm text-amber-800">ผล 2Q ผิดปกติ — ต้องประเมิน 9Q/8Q และบันทึกใน JHCIS ด้วยตนเอง ระบบจะไม่ส่งรายการนี้เข้า JHCIS อัตโนมัติ</div>}
            <div className="pt-1 text-sm font-medium">ผลปกติที่ให้ลงรหัส PP</div>
            <Check label="ตรวจคัดกรองมะเร็งเต้านมด้วยตนเอง ผลปกติ (1B0030)" checked={f.breastNormal} onChange={(v) => set('breastNormal', v)} />
            <Check label="ประเมิน 9Q/8Q ผลปกติ ไม่มีแนวโน้มฆ่าตัวตาย (1B0260, 1B0270)" checked={f.mentalNormal} onChange={(v) => set('mentalNormal', v)} />
            <Check label="คัดกรองสารกำจัดศัตรูพืช ผลปกติ (1B1170)" checked={f.pesticideNormal} onChange={(v) => set('pesticideNormal', v)} />
          </div>
        </fieldset>
        <fieldset className="rounded-xl border p-3"><legend className="px-1 text-sm font-semibold">ยาที่จ่าย</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Ferrous fumarate 200 mg (เม็ด) — 1×3 หลังอาหาร"><input className={inp} inputMode="numeric" value={f.ferrousQty} onChange={(e) => set('ferrousQty', e.target.value)} /></Field>
            <Field label="Folic acid 5 mg (เม็ด) — 1 เม็ดก่อนนอน"><input className={inp} inputMode="numeric" value={f.folicQty} onChange={(e) => set('folicQty', e.target.value)} /></Field>
          </div>
          <p className="mt-2 text-xs text-slate-500">รหัสวินิจฉัยที่ลง: Z13.0 (หลัก), Z13.1, Z13.3, Z13.6 · อาการสำคัญ: โครงการแก้ไขใสไม่ซีด · เจ้าหน้าที่ต้องกด "ปิดสิทธิ" ใน JHCIS เอง</p>
        </fieldset>
      </div>
    </Modal>
  );
}

export default function IronProgram() {
  const villages = useVillages(); const [rows, setRows] = useState(null); const [form, setForm] = useState(false); const [del, setDel] = useState(null); const [q, setQ] = useState(''); const [busy, setBusy] = useState(false); const [msg, setMsg] = useState('');
  useEffect(() => onSnapshot(collection(db, 'ncdScreenings'), (s) => setRows(s.docs.map((d) => ({ id: d.id, ...d.data() })).filter((r) => r.program === 'iron').sort((a, b) => String(b.screenDate).localeCompare(String(a.screenDate)))), () => setRows([])), []);
  const list = useMemo(() => (rows || []).filter((r) => !q || `${r.name} ${r.cid}`.includes(q.trim())), [rows, q]);
  const sendable = (r) => r.jhcis === 'pending' && !(r.q2a || r.q2b || r.q3);
  const toQueue = (rows || []).filter(sendable);
  const queueAll = async () => {
    setBusy(true); setMsg('');
    try { for (let i = 0; i < toQueue.length; i += 400) { const b = writeBatch(db); toQueue.slice(i, i + 400).forEach((r) => b.update(doc(db, 'ncdScreenings', r.id), { jhcis: 'queued', queuedAt: serverTimestamp() })); await b.commit(); }
      await writeAudit({ action: 'update', module: 'iron-program', label: `ส่งเข้าคิว JHCIS ${toQueue.length} ราย` }); setMsg(`ส่งเข้าคิวแล้ว ${toQueue.length} ราย — ให้เครื่อง JHCIS รัน iron-writeback.bat`); }
    catch (e) { setMsg('ไม่สำเร็จ: ' + (e.code || e.message)); } finally { setBusy(false); }
  };
  return (
    <div className="space-y-4">
      <PageHeader icon={Pill} emoji="💊" title="โครงการแก้ไขใสไม่ซีด (ยาเสริมธาตุเหล็ก)" subtitle="หญิงอายุ 13–45 ปี · Ferrous + Folic · คัดกรอง NCD · บันทึกเข้า JHCIS (80 บาท/ครั้ง/ปี)" />
      <div className="flex flex-wrap items-center gap-2">
        <button className="btn btn-primary" onClick={() => setForm(true)}><Plus className="h-4 w-4" /> บันทึกรายใหม่</button>
        <button className="btn-outline" onClick={queueAll} disabled={busy || !toQueue.length}><DatabaseZap className="h-4 w-4" /> ส่งเข้าคิว JHCIS ({toQueue.length})</button>
        <div className="relative ml-auto w-full sm:w-64"><Search className="absolute left-2 top-2.5 h-4 w-4 text-slate-400" /><input className="input w-full pl-8" placeholder="ค้นหาชื่อ/เลขบัตร" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" /></div>
      </div>
      {msg && <div role="status" className="rounded-lg bg-sky-50 p-2 text-sm text-sky-800">{msg}</div>}
      {rows === null ? <Spinner /> : !list.length ? <EmptyState title="ยังไม่มีรายการ" hint="กด “บันทึกรายใหม่”" /> : (
        <div className="space-y-2">{list.map((r) => { const [t, c] = ST[r.jhcis] || ST.pending; return (
          <div key={r.id} className="card flex flex-wrap items-center gap-2 p-3 text-sm">
            <b>{r.name}</b><span className="text-slate-500">อายุ {r.age} ปี · หมู่ {r.villageNo} · {fmtDate(r.screenDate)}</span>
            <Badge className={c}>{t}</Badge>{(r.q2a || r.q2b || r.q3) && <Badge className="bg-amber-100 text-amber-800">2Q ผิดปกติ — ลง JHCIS เอง</Badge>}
            {r.jhcis === 'done' && r.jhcisVisitno && <span className="text-xs text-slate-500">visitno {r.jhcisVisitno}</span>}
            {r.jhcisError && <span className="w-full text-xs text-red-700">{r.jhcisError}</span>}
            {r.jhcis !== 'done' && <button className="ml-auto text-red-600" aria-label="ลบ" onClick={() => setDel(r)}><Trash2 className="h-4 w-4" /></button>}
          </div>); })}</div>)}
      {form && <IronForm villages={villages} onClose={() => setForm(false)} onSaved={() => setForm(false)} />}
      {del && <ConfirmDialog title="ลบรายการนี้?" message={`${del.name} — ลบแล้วกู้คืนไม่ได้`} onCancel={() => setDel(null)} onConfirm={async () => { await deleteDoc(doc(db, 'ncdScreenings', del.id)); await writeAudit({ action: 'delete', module: 'iron-program', label: del.name }); setDel(null); }} />}
    </div>
  );
}
