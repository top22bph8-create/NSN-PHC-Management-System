// โครงการแก้ไขใสไม่ซีด: จ่ายยาเสริมธาตุเหล็ก+โฟลิก หญิง 13–45 ปี (80 บาท/ปี) + คัดกรอง NCD
// บันทึกในคอลเลกชัน ncdScreenings (program='iron') → เจ้าหน้าที่ "ส่งเข้าคิว" → เครื่อง JHCIS รัน iron-writeback เขียนเป็นวิสิตใหม่ (ปิดสิทธิเองใน JHCIS)
import { useEffect, useMemo, useState } from 'react';
import { addDoc, collection, deleteDoc, doc, onSnapshot, serverTimestamp, updateDoc, writeBatch } from 'firebase/firestore';
import { BadgeCheck, Copy, DatabaseZap, Download, FileSpreadsheet, Pill, Plus, QrCode, Search, Trash2 } from 'lucide-react';
import QRCode from 'qrcode';
import { db } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { writeAudit } from '../lib/audit';
import { todayStr, fmtDate } from '../lib/thai';
import { ageFromBirth, calcBmi, validCid } from '../lib/ncdScreen';
import { PageHeader } from '../components/Logo';
import { exportXlsx } from '../lib/exportFile';
import { getNcdPublic, ironTargetStatus, ironVillageUrl, villageKey } from '../lib/ncdPublic';
import ThaiDateInput from '../components/ThaiDateInput';
import { Badge, ConfirmDialog, EmptyState, Modal, Spinner } from '../components/ui';
import { useVillages } from '../modules/outbreak/outbreakRefs';
import IronFields, { Field } from './iron/IronFields';

const EMPTY = () => ({ cid: '', name: '', birthDate: '', villageNo: '', houseNo: '', screenDate: todayStr(), screenPlace: 'community', weight: '', height: '', waist: '', sbp1: '', dbp1: '', pulse: '', glucose: '', fasting: false,
  smokeStatus: 'never', alcoholFreq: 'none', q2a: false, q2b: false, q3: false, breastNormal: true, mentalNormal: true, pesticideNormal: true, ferrousQty: 52, folicQty: 52, note: '' });
const ST = { pending: ['รอส่งเข้าคิว', 'bg-slate-100 text-slate-700'], queued: ['อยู่ในคิว JHCIS', 'bg-sky-100 text-sky-800'], done: ['บันทึกใน JHCIS แล้ว', 'bg-emerald-100 text-emerald-800'], error: ['มีข้อผิดพลาด', 'bg-red-100 text-red-800'] };


function IronForm({ villages, onClose, onSaved }) {
  const { profile } = useAuth();
  const [f, setF] = useState(EMPTY()); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const set = (k, v) => setF((p) => ({ ...p, [k]: v }));
  const age = ageFromBirth(f.birthDate, f.screenDate ? new Date(f.screenDate) : new Date());
  const bmi = calcBmi(f.weight, f.height);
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
        <IronFields f={f} set={set} bmi={bmi} />
      </div>
    </Modal>
  );
}

// QR รายหมู่บ้านสำหรับ อสม. (ใช้รหัสหลัก/สวิตช์เปิด-ปิดเดียวกับ QR คัดกรอง NCD — จัดการที่หน้า "คัดกรอง NCD")
function QrModal({ villages, onClose }) {
  const [cfg, setCfg] = useState(null); const [vq, setVq] = useState({}); const [msg, setMsg] = useState('');
  useEffect(() => { getNcdPublic().then(setCfg).catch(() => setCfg({ enabled: false, token: '' })); }, []);
  useEffect(() => {
    if (!cfg?.token || !villages?.length) return undefined; let live = true;
    (async () => { const out = {}; for (const v of villages) { const k = await villageKey(cfg.token, v.no, 'iron'); const link = ironVillageUrl(k, v.no); out[v.no] = { link, img: await QRCode.toDataURL(link, { width: 640, margin: 1, errorCorrectionLevel: 'M' }) }; } if (live) setVq(out); })().catch(() => {});
    return () => { live = false; };
  }, [cfg?.token, villages]);
  const copy = async (link) => { try { await navigator.clipboard.writeText(link); setMsg('คัดลอกลิงก์แล้ว'); } catch { setMsg('คัดลอกไม่ได้ — กดค้างที่ลิงก์'); } };
  return (
    <Modal wide title="QR สำหรับ อสม. — โครงการยาเหล็ก (รายหมู่บ้าน)" onClose={onClose} footer={<button className="btn btn-outline" onClick={onClose}>ปิด</button>}>
      {!cfg ? <Spinner /> : !cfg.token ? <p className="text-sm text-slate-600">ยังไม่ได้สร้างรหัสลิงก์ อสม. — Super Admin ต้องกด “ลิงก์/QR อสม.” ที่หน้า “ระบบคัดกรองกลุ่มเสี่ยง NCD” เพื่อสร้างรหัสก่อน (ใช้รหัสเดียวกัน)</p> : (
        <div className="space-y-2 text-sm">
          {!cfg.enabled && <div className="rounded-lg bg-amber-50 p-2 text-amber-800">ขณะนี้ปิดรับข้อมูลจาก อสม. (เปิดได้ที่หน้าคัดกรอง NCD) QR จะใช้ไม่ได้จนกว่าจะเปิด</div>}
          <p className="text-xs text-slate-500">QR แต่ละหมู่แสดงเฉพาะหญิง 13–45 ปีของหมู่นั้นที่ยังไม่ได้รับยาในปีงบนี้ (ต้องรันตัวส่งรายชื่อที่เครื่อง JHCIS ก่อน) · QR นี้ใช้แทน QR คัดกรอง NCD ไม่ได้</p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {(villages || []).map((v) => (
              <div key={v.no} className="rounded-xl border p-2 text-center">
                <div className="mb-1 text-sm font-semibold">ม.{v.no} {v.name}</div>
                {vq[v.no] ? <img src={vq[v.no].img} alt={`QR หมู่ ${v.no}`} className="mx-auto h-36 w-36" /> : <div className="mx-auto h-36 w-36 animate-pulse rounded bg-slate-100" />}
                {vq[v.no] && <div className="mt-1 flex justify-center gap-1"><button className="btn btn-outline !px-2 !py-1 text-xs" onClick={() => copy(vq[v.no].link)}><Copy className="h-3 w-3" /> ลิงก์</button><a className="btn btn-outline !px-2 !py-1 text-xs" href={vq[v.no].img} download={`qr-iron-moo${v.no}.png`}><Download className="h-3 w-3" /> QR</a></div>}
              </div>))}
          </div>
          {msg && <div role="status" className="text-xs text-slate-600">{msg}</div>}
        </div>)}
    </Modal>
  );
}

// เป้าหมายรายหมู่บ้าน: ทำแล้ว (JHCIS มีค่าบริการ 14001 ปีงบนี้ หรือบันทึกในแอปแล้ว) / ยังไม่ทำ
function Targets({ villages }) {
  const [st, setSt] = useState(null); const [err, setErr] = useState(''); const [v, setV] = useState(''); const [qrOpen, setQrOpen] = useState(false); const [busy, setBusy] = useState(false);
  const load = async (no = v) => { setBusy(true); setErr(''); try { setSt(await ironTargetStatus(no ? { v: no } : {})); } catch (e) { setErr(e.message); } finally { setBusy(false); } };
  useEffect(() => { load(''); /* eslint-disable-next-line */ }, []);
  const vName = (no) => (villages || []).find((x) => x.no === String(no))?.name || '';
  const rows = st ? Object.entries(st.villages).sort((a, b) => Number(a[0]) - Number(b[0])) : [];
  const sum = rows.reduce((a, [, c]) => ({ t: a.t + c.total, d: a.d + c.jh + c.appOnly }), { t: 0, d: 0 });
  const todo = (st?.people || []).filter((p) => !p.status);
  const ageOf = (b) => { const x = String(b || '').split('-').map(Number); if (!x[0]) return ''; const n = new Date(); let a = n.getFullYear() - x[0]; if (n.getMonth() + 1 < x[1] || (n.getMonth() + 1 === x[1] && n.getDate() < x[2])) a -= 1; return a; };
  const exportTodo = () => exportXlsx((st.people || []).map((p, i) => ({ 'ลำดับ': i + 1, 'ชื่อ-สกุล': p.name, 'อายุ': ageOf(p.birth), 'บ้านเลขที่': p.hno, 'เลขบัตร (ปิดบัง)': p.mask, 'สถานะ': p.status === 'jh' ? 'รับแล้ว (JHCIS)' : p.status === 'app' ? 'บันทึกในแอปแล้ว' : 'ยังไม่ได้รับ' })), `หมู่${v}`, `เป้าหมายยาเหล็ก_หมู่${v}_${vName(v)}`);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <button className="btn-outline" onClick={() => setQrOpen(true)}><QrCode className="h-4 w-4" /> QR อสม. รายหมู่บ้าน</button>
        <button className="btn-outline" onClick={() => load(v)} disabled={busy}>รีเฟรช</button>
        {st?.asOf && <span className="text-xs text-slate-500">รายชื่อจาก JHCIS ณ {st.asOf} · ปีงบประมาณเริ่ม {fmtDate(st.fy)}</span>}
      </div>
      {err && <div role="alert" className="rounded-lg bg-red-50 p-2 text-sm text-red-700">{err}</div>}
      {!st ? <Spinner /> : !rows.length ? <EmptyState title="ยังไม่มีรายชื่อกลุ่มเป้าหมาย" hint="ให้เครื่อง JHCIS รัน iron-targets.bat เพื่อส่งรายชื่อหญิง 13–45 ปีรายหมู่บ้าน" /> : (
        <div className="overflow-x-auto rounded-xl border bg-white">
          <table className="w-full text-sm"><thead className="bg-slate-50 text-left"><tr><th className="p-2">หมู่บ้าน</th><th className="p-2 text-right">เป้าหมาย</th><th className="p-2 text-right">ทำแล้ว</th><th className="p-2 text-right">ยังไม่ทำ</th><th className="p-2 text-right">%</th><th className="p-2" /></tr></thead>
            <tbody>{rows.map(([no, c]) => { const d = c.jh + c.appOnly; return (
              <tr key={no} className={`border-t ${String(v) === no ? 'bg-rose-50' : ''}`}><td className="p-2">ม.{no} {vName(no)}</td><td className="p-2 text-right">{c.total}</td><td className="p-2 text-right text-emerald-700">{d}</td><td className="p-2 text-right font-semibold text-rose-700">{c.total - d}</td><td className="p-2 text-right">{c.total ? Math.round((d / c.total) * 100) : 0}%</td>
                <td className="p-2 text-right"><button className="btn-outline !py-1 text-xs" onClick={() => { setV(no); load(no); }}>ดูรายชื่อ</button></td></tr>); })}
              <tr className="border-t bg-slate-50 font-semibold"><td className="p-2">รวม</td><td className="p-2 text-right">{sum.t}</td><td className="p-2 text-right text-emerald-700">{sum.d}</td><td className="p-2 text-right text-rose-700">{sum.t - sum.d}</td><td className="p-2 text-right">{sum.t ? Math.round((sum.d / sum.t) * 100) : 0}%</td><td /></tr></tbody></table>
        </div>)}
      {v && st?.people?.length > 0 && (
        <div className="space-y-2 rounded-xl border bg-white p-3">
          <div className="flex flex-wrap items-center gap-2"><b>หมู่ {v} {vName(v)}</b><Badge className="bg-rose-100 text-rose-800">ยังไม่ได้รับ {todo.length}</Badge><button className="btn-outline ml-auto !py-1 text-xs" onClick={exportTodo}><FileSpreadsheet className="h-4 w-4" /> ส่งออก Excel</button></div>
          <ul className="divide-y text-sm">{st.people.map((p) => (<li key={p.id} className="flex flex-wrap items-center gap-2 py-1.5"><span className="font-medium">{p.name}</span><span className="text-xs text-slate-500">อายุ {ageOf(p.birth)} ปี · บ้านเลขที่ {p.hno || '-'} · {p.mask || 'ไม่มีเลขบัตร'}</span>
            <Badge className={p.status === 'jh' ? 'bg-emerald-100 text-emerald-800' : p.status === 'app' ? 'bg-sky-100 text-sky-800' : 'bg-rose-100 text-rose-800'}>{p.status === 'jh' ? 'รับแล้ว (JHCIS)' : p.status === 'app' ? 'บันทึกในแอปแล้ว' : 'ยังไม่ได้รับ'}</Badge></li>))}</ul>
        </div>)}
      {qrOpen && <QrModal villages={villages} onClose={() => setQrOpen(false)} />}
    </div>
  );
}

export default function IronProgram() {
  const villages = useVillages(); const [rows, setRows] = useState(null); const [form, setForm] = useState(false); const [del, setDel] = useState(null); const [q, setQ] = useState(''); const [busy, setBusy] = useState(false); const [msg, setMsg] = useState(''); const [tab, setTab] = useState('target');
  useEffect(() => onSnapshot(collection(db, 'ncdScreenings'), (s) => setRows(s.docs.map((d) => ({ id: d.id, ...d.data() })).filter((r) => r.program === 'iron').sort((a, b) => String(b.screenDate).localeCompare(String(a.screenDate)))), () => setRows([])), []);
  const list = useMemo(() => (rows || []).filter((r) => !q || `${r.name} ${r.cid}`.includes(q.trim())), [rows, q]);
  // รายการของ อสม. ต้องให้เจ้าหน้าที่ "ตรวจแล้ว" ก่อนจึงเข้าคิวได้ · 2Q ผิดปกติไม่เข้าคิว (ลง JHCIS เอง)
  const sendable = (r) => r.jhcis === 'pending' && !(r.q2a || r.q2b || r.q3) && (r.source !== 'asm' || r.review === 'approved');
  const toQueue = (rows || []).filter(sendable); const waiting = (rows || []).filter((r) => r.source === 'asm' && r.review !== 'approved' && r.jhcis === 'pending').length;
  const queueAll = async () => {
    setBusy(true); setMsg('');
    try { for (let i = 0; i < toQueue.length; i += 400) { const b = writeBatch(db); toQueue.slice(i, i + 400).forEach((r) => b.update(doc(db, 'ncdScreenings', r.id), { jhcis: 'queued', queuedAt: serverTimestamp() })); await b.commit(); }
      await writeAudit({ action: 'update', module: 'iron-program', label: `ส่งเข้าคิว JHCIS ${toQueue.length} ราย` }); setMsg(`ส่งเข้าคิวแล้ว ${toQueue.length} ราย — ให้เครื่อง JHCIS รัน iron-writeback.bat`); }
    catch (e) { setMsg('ไม่สำเร็จ: ' + (e.code || e.message)); } finally { setBusy(false); }
  };
  const approve = (r) => updateDoc(doc(db, 'ncdScreenings', r.id), { review: 'approved' });
  return (
    <div className="space-y-4">
      <PageHeader icon={Pill} emoji="💊" title="โครงการแก้ไขใสไม่ซีด (ยาเสริมธาตุเหล็ก)" subtitle="หญิงอายุ 13–45 ปี · Ferrous + Folic · คัดกรอง NCD · บันทึกเข้า JHCIS (80 บาท/ครั้ง/ปี)" />
      <div role="tablist" className="flex gap-2">
        {[['target', 'เป้าหมายรายหมู่บ้าน / QR อสม.'], ['records', `รายการที่บันทึก${rows ? ` (${rows.length})` : ''}`]].map(([k, t]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`rounded-full px-4 py-2 text-sm font-semibold ${tab === k ? 'bg-rose-600 text-white' : 'bg-white text-slate-700 ring-1 ring-slate-200'}`}>{t}</button>)}
      </div>
      {tab === 'target' ? <Targets villages={villages} /> : (<>
        <div className="flex flex-wrap items-center gap-2">
          <button className="btn btn-primary" onClick={() => setForm(true)}><Plus className="h-4 w-4" /> บันทึกรายใหม่</button>
          <button className="btn-outline" onClick={queueAll} disabled={busy || !toQueue.length}><DatabaseZap className="h-4 w-4" /> ส่งเข้าคิว JHCIS ({toQueue.length})</button>
          {waiting > 0 && <Badge className="bg-amber-100 text-amber-800">อสม. ส่งมารอตรวจสอบ {waiting}</Badge>}
          <div className="relative ml-auto w-full sm:w-64"><Search className="absolute left-2 top-2.5 h-4 w-4 text-slate-400" /><input className="input w-full pl-8" placeholder="ค้นหาชื่อ/เลขบัตร" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" /></div>
        </div>
        {msg && <div role="status" className="rounded-lg bg-sky-50 p-2 text-sm text-sky-800">{msg}</div>}
        {rows === null ? <Spinner /> : !list.length ? <EmptyState title="ยังไม่มีรายการ" hint="กด “บันทึกรายใหม่” หรือรอ อสม. ส่งผ่าน QR" /> : (
          <div className="space-y-2">{list.map((r) => { const [t, c] = ST[r.jhcis] || ST.pending; return (
            <div key={r.id} className="card flex flex-wrap items-center gap-2 p-3 text-sm">
              <b>{r.name}</b><span className="text-slate-500">อายุ {r.age} ปี · หมู่ {r.villageNo} · {fmtDate(r.screenDate)}{r.source === 'asm' ? ` · ${r.screenedBy}` : ''}</span>
              <Badge className={c}>{t}</Badge>{(r.q2a || r.q2b || r.q3) && <Badge className="bg-amber-100 text-amber-800">2Q ผิดปกติ — ลง JHCIS เอง</Badge>}
              {r.source === 'asm' && r.review !== 'approved' && r.jhcis === 'pending' && <button className="btn-outline !py-1 text-xs" onClick={() => approve(r)}><BadgeCheck className="h-4 w-4" /> ตรวจแล้ว</button>}
              {r.jhcis === 'done' && r.jhcisVisitno && <span className="text-xs text-slate-500">visitno {r.jhcisVisitno}</span>}
              {r.jhcisError && <span className="w-full text-xs text-red-700">{r.jhcisError}</span>}
              {r.jhcis !== 'done' && <button className="ml-auto text-red-600" aria-label="ลบ" onClick={() => setDel(r)}><Trash2 className="h-4 w-4" /></button>}
            </div>); })}</div>)}
      </>)}
      {form && <IronForm villages={villages} onClose={() => setForm(false)} onSaved={() => setForm(false)} />}
      {del && <ConfirmDialog message={`${del.name} — ลบแล้วกู้คืนไม่ได้`} onCancel={() => setDel(null)} onConfirm={async () => { await deleteDoc(doc(db, 'ncdScreenings', del.id)); await writeAudit({ action: 'delete', module: 'iron-program', label: del.name }); setDel(null); }} />}
    </div>
  );
}
