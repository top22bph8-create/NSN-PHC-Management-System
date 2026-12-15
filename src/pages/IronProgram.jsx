// โครงการแก้ไขใสไม่ซีด: จ่ายยาเสริมธาตุเหล็ก+โฟลิก หญิง 13–45 ปี (80 บาท/ปี) + คัดกรอง NCD
// บันทึกในคอลเลกชัน ncdScreenings (program='iron') → เจ้าหน้าที่ "ส่งเข้าคิว" → เครื่อง JHCIS รัน iron-writeback เขียนเป็นวิสิตใหม่ (ปิดสิทธิเองใน JHCIS)
import { useCallback, useEffect, useMemo, useState } from 'react';
import { addDoc, collection, deleteDoc, doc, onSnapshot, serverTimestamp, updateDoc, writeBatch } from 'firebase/firestore';
import { BadgeCheck, ClipboardList, Copy, DatabaseZap, Download, FileSpreadsheet, Heart, KeyRound, MapPinned, Plus, Printer, QrCode, Tag, RefreshCw, Trash2, Users } from 'lucide-react';
import QRCode from 'qrcode';
import { db } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { writeAudit } from '../lib/audit';
import { todayStr, fmtDate } from '../lib/thai';
import { ageFromBirth, calcBmi, deriveRow, validCid } from '../lib/ncdScreen';
import { PageHeader } from '../components/Logo';
import { exportXlsx } from '../lib/exportFile';
import { getNcdPublic, ironTargetStatus, ironVillageUrl, villageKey } from '../lib/ncdPublic';
import ThaiDateInput from '../components/ThaiDateInput';
import { Badge, ConfirmDialog, EmptyState, Modal, Spinner } from '../components/ui';
import { useVillages } from '../modules/outbreak/outbreakRefs';
import IronFields, { Field } from './iron/IronFields';
import PrintForms, { printOne } from './ncd/PrintForms';
import AuthenQueue from './ncd/AuthenQueue';
import AsmDaily from './ncd/AsmDaily';
import IronReport from './ncd/IronReport';
import IronLabel from './ncd/IronLabel';
import IronRegister from './ncd/IronRegister';
import IronVillageList from './ncd/IronVillageList';
import { hasLast, randomVitals } from '../lib/ironVitals';
import { JhcisModal } from './ncd/NcdTools';
import { QmLoginButton, WatchStarter } from '../components/SyncNowButton';
import { searchPeople } from '../lib/personSearch';
import { ScreenerDefaultButton, ScreenerSelect, useJhcisStaff, lastScreener, rememberScreener } from '../lib/jhcisStaff';

const EMPTY = () => ({ phone: '', cid: '', name: '', birthDate: '', villageNo: '', houseNo: '', screenDate: todayStr(), screenPlace: 'community', weight: '', height: '', waist: '', sbp1: '', dbp1: '', pulse: '', glucose: '', fasting: false,
  smokeStatus: 'never', alcoholFreq: 'none', q2a: false, q2b: false, q3: false, breastNormal: true, mentalNormal: true, pesticideNormal: true, ferrousQty: 52, folicQty: 52, note: '' });
const ST = { pending: ['รอส่งเข้าคิว', 'bg-slate-100 text-slate-700'], queued: ['อยู่ในคิว JHCIS', 'bg-sky-100 text-sky-800'], done: ['บันทึกใน JHCIS แล้ว', 'bg-emerald-100 text-emerald-800'], error: ['มีข้อผิดพลาด', 'bg-red-100 text-red-800'] };


// ป๊อปอัพ: เคยได้รับบริการ/เรียกเก็บแล้วในปีงบนี้ — ไม่อนุญาตให้บันทึกซ้ำ (ปีงบประมาณนับจาก 1 ต.ค. ของทุกปี)
function IronDupNotice({ info, fy, onClose }) {
  return (
    <Modal title="⚠️ เคยให้บริการในปีงบประมาณนี้แล้ว" onClose={onClose} footer={<button className="btn btn-primary w-full" onClick={onClose}>รับทราบ</button>}>
      <div className="space-y-3 text-sm">
        <p><b>{info.name || 'ผู้รับบริการรายนี้'}</b> เคยได้รับบริการโครงการสาวไทยแก้มแดง (ยาเสริมธาตุเหล็ก/Z13.0) ในปีงบประมาณนี้แล้ว เมื่อวันที่ <b className="text-red-700">{info.date ? fmtDate(info.date) : 'ไม่ทราบวันที่'}</b> <span className="text-xs text-slate-500">({info.status === 'jh' ? 'บันทึกใน JHCIS' : 'บันทึกในแอปนี้ (รอนำเข้า JHCIS)'})</span></p>
        <p className="rounded-xl bg-red-50 p-3 text-red-800 ring-1 ring-red-200">🚫 ระบบ<b>ไม่อนุญาตให้บันทึกซ้ำ</b> เนื่องจากบริการนี้เบิกได้ <b>1 ครั้งต่อคนต่อปีงบประมาณ</b> (ปีงบประมาณนับจาก 1 ตุลาคม{fy ? ` — ปีนี้เริ่ม ${fmtDate(fy)}` : ''}) จะบันทึกใหม่ได้เมื่อเข้าสู่ปีงบประมาณถัดไป</p>
      </div>
    </Modal>
  );
}

function IronForm({ villages, init, onClose, onSaved }) {
  const { profile } = useAuth();
  const [f, setF] = useState({ ...EMPTY(), ...(init || {}) }); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const [dup, setDup] = useState(null); const [fyS, setFyS] = useState('');
  const set = (k, v) => setF((p) => ({ ...p, [k]: v }));
  useEffect(() => { // พิมพ์/เลือกเลขบัตรครบ 13 หลัก → ตรวจ JHCIS/แอปทันทีว่าได้รับบริการในปีงบนี้แล้วหรือยัง
    const cid = String(f.cid || '').replace(/\D/g, ''); if (cid.length !== 13 || !validCid(cid)) return undefined; let live = true;
    ironTargetStatus({ cid }).then((r) => { if (!live) return; setFyS(r?.fy || ''); if (r?.found) { setDup(r.found); setErr('รายนี้ได้รับบริการในปีงบประมาณนี้แล้ว — ไม่อนุญาตให้บันทึกซ้ำ'); } }).catch(() => {});
    return () => { live = false; };
  }, [f.cid]); // eslint-disable-line react-hooks/exhaustive-deps
  const randomize = () => setF((p) => ({ ...p, ...randomVitals(p.last) }));
  useEffect(() => { setF((p) => (p.weight || p.sbp1 ? p : { ...p, ...randomVitals(p.last) })); }, []); // เติมค่าปกติอัตโนมัติจากผลมารับบริการล่าสุด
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
      const chk = (await ironTargetStatus({ cid }).catch(() => null)); // ตรวจซ้ำกับ JHCIS/แอปอีกรอบก่อนบันทึกจริง
      if (chk?.found) { setFyS(chk.fy || ''); setDup(chk.found); setBusy(false); return setErr('รายนี้ได้รับบริการในปีงบประมาณนี้แล้ว — ไม่อนุญาตให้บันทึกซ้ำ'); }
      const { last: _l, ...fRest } = f; const data = { ...fRest, cid, name: f.name.trim(), sex: 'F', age, ageGroup: age <= 34 ? '15-34' : '35-59', bmi, program: 'iron', ferrousQty: Number(f.ferrousQty), folicQty: Number(f.folicQty),
        jhcis: 'pending', screenedBy: profile?.name || profile?.email || '', createdAt: serverTimestamp(),
        phone: String(f.phone || '').replace(/\D/g, ''), authen: { status: 'requested', auto: true, phone: String(f.phone || '').replace(/\D/g, ''), requestedBy: profile?.name || profile?.email || '', requestedAt: serverTimestamp() } };
      const r = await addDoc(collection(db, 'ncdScreenings'), data);
      await writeAudit({ action: 'create', module: 'iron-program', docId: r.id, label: data.name });
      onSaved();
    } catch (e) { setErr(e.message || 'บันทึกไม่สำเร็จ'); } finally { setBusy(false); }
  };
  const inp = 'input w-full';
  return (
    <>
    <Modal wide title="🌸 บันทึก โครงการสาวไทยแก้มแดง" onClose={onClose}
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
        <IronFields onRandom={randomize} hasLast={hasLast(f.last)} f={f} set={set} bmi={bmi} />
      </div>
    </Modal>
    {dup && <IronDupNotice info={dup} fy={fyS} onClose={() => setDup(null)} />}
    </>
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


const B = 'inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-semibold shadow-sm transition active:scale-95 disabled:opacity-50';
const BTN_P = `${B} bg-gradient-to-r from-rose-500 to-pink-500 text-white hover:from-rose-600 hover:to-pink-600`;
const BTN_O = `${B} bg-white text-rose-700 ring-1 ring-rose-200 hover:bg-rose-50`;
const ageOf = (b) => { const x = String(b || '').split('-').map(Number); if (!x[0]) return ''; const n = new Date(); let a = n.getFullYear() - x[0]; if (n.getMonth() + 1 < x[1] || (n.getMonth() + 1 === x[1] && n.getDate() < x[2])) a -= 1; return a; };
const norm = (t) => String(t || '').replace(/\s+/g, '').toLowerCase();
const STAT = { jh: ['รับแล้ว (JHCIS)', 'bg-emerald-100 text-emerald-800'], app: ['บันทึกในแอปแล้ว', 'bg-sky-100 text-sky-800'], '': ['ยังไม่ได้รับ', 'bg-rose-100 text-rose-700'] };

// โหลดสถานะเป้าหมาย (ยอดรายหมู่ + รายชื่อของหมู่ที่เลือก)
function useStatus() {
  const [st, setSt] = useState(null); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const load = useCallback(async (v) => { setBusy(true); setErr(''); try { setSt(await ironTargetStatus(v ? { v } : {})); } catch (e) { setErr(e.message); } finally { setBusy(false); } }, []);
  useEffect(() => { load(''); }, [load]);
  return { st, err, busy, load };
}

function Bar({ pct }) { return <div className="h-2 overflow-hidden rounded-full bg-rose-100"><div className="h-full rounded-full bg-gradient-to-r from-rose-400 to-pink-500 transition-all" style={{ width: `${Math.min(100, pct)}%` }} /></div>; }

const VTONE = [
  { emoji: '🏡', head: 'from-rose-100 to-pink-50', ring: 'ring-rose-200', txt: 'text-rose-800', sub: 'text-rose-500', stroke: '#e11d48', bar: 'from-rose-400 to-pink-500', btn: 'from-rose-500 to-pink-500' },
  { emoji: '🌳', head: 'from-emerald-100 to-green-50', ring: 'ring-emerald-200', txt: 'text-emerald-800', sub: 'text-emerald-600', stroke: '#059669', bar: 'from-emerald-400 to-green-500', btn: 'from-emerald-500 to-green-600' },
  { emoji: '🌾', head: 'from-amber-100 to-yellow-50', ring: 'ring-amber-200', txt: 'text-amber-800', sub: 'text-amber-600', stroke: '#d97706', bar: 'from-amber-400 to-yellow-500', btn: 'from-amber-500 to-orange-500' },
  { emoji: '🏞️', head: 'from-sky-100 to-cyan-50', ring: 'ring-sky-200', txt: 'text-sky-800', sub: 'text-sky-600', stroke: '#0284c7', bar: 'from-sky-400 to-cyan-500', btn: 'from-sky-500 to-blue-600' },
  { emoji: '🌻', head: 'from-orange-100 to-amber-50', ring: 'ring-orange-200', txt: 'text-orange-800', sub: 'text-orange-600', stroke: '#ea580c', bar: 'from-orange-400 to-amber-500', btn: 'from-orange-500 to-red-500' },
  { emoji: '🪻', head: 'from-violet-100 to-purple-50', ring: 'ring-violet-200', txt: 'text-violet-800', sub: 'text-violet-600', stroke: '#7c3aed', bar: 'from-violet-400 to-purple-500', btn: 'from-violet-500 to-purple-600' },
  { emoji: '🌿', head: 'from-teal-100 to-lime-50', ring: 'ring-teal-200', txt: 'text-teal-800', sub: 'text-teal-600', stroke: '#0d9488', bar: 'from-teal-400 to-lime-500', btn: 'from-teal-500 to-emerald-600' },
  { emoji: '🌺', head: 'from-fuchsia-100 to-pink-50', ring: 'ring-fuchsia-200', txt: 'text-fuchsia-800', sub: 'text-fuchsia-600', stroke: '#c026d3', bar: 'from-fuchsia-400 to-pink-500', btn: 'from-fuchsia-500 to-pink-600' },
];
function Ring({ pct, stroke, txt }) {
  const r = 18; const C = 2 * Math.PI * r; const v = Math.min(100, pct);
  return <div className="relative h-14 w-14 shrink-0"><svg viewBox="0 0 44 44" className="h-14 w-14 -rotate-90"><circle cx="22" cy="22" r={r} fill="none" stroke="#fff" strokeOpacity=".7" strokeWidth="5" /><circle cx="22" cy="22" r={r} fill="none" stroke={stroke} strokeWidth="5" strokeLinecap="round" strokeDasharray={`${(C * v) / 100} ${C}`} /></svg><span className={`absolute inset-0 grid place-items-center text-xs font-extrabold ${txt}`}>{pct}%</span></div>;
}

// ภาพรวม: การ์ดสรุป + การ์ดรายหมู่บ้าน + ปุ่ม QR
function Overview({ st, err, busy, load, villages, goRecord }) {
  const [qrOpen, setQrOpen] = useState(false); const [printOpen, setPrintOpen] = useState(false); const [vl, setVl] = useState(null);
  const vName = (no) => (villages || []).find((x) => x.no === String(no))?.name || '';
  const rows = st ? Object.entries(st.villages).sort((a, b) => Number(a[0]) - Number(b[0])) : [];
  const sum = rows.reduce((a, [, c]) => ({ t: a.t + c.total, d: a.d + c.jh + c.appOnly }), { t: 0, d: 0 });
  const pct = sum.t ? Math.round((sum.d / sum.t) * 100) : 0;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <button className={BTN_P} onClick={() => setQrOpen(true)}><QrCode className="h-5 w-5" /> QR สำหรับ อสม. รายหมู่บ้าน</button>
        <button className={BTN_O} onClick={() => setPrintOpen(true)}><Printer className="h-4 w-4" /> พิมพ์แบบคัดกรอง อสม.</button>
        <button className={BTN_O} onClick={() => load('')} disabled={busy}><RefreshCw className={`h-4 w-4 ${busy ? 'animate-spin' : ''}`} /> รีเฟรช</button>
        {st?.asOf && <span className="text-xs text-slate-500">รายชื่อจาก JHCIS ณ {st.asOf} · ปีงบประมาณเริ่ม {fmtDate(st.fy)}</span>}
      </div>
      {err && <div role="alert" className="rounded-lg bg-red-50 p-2 text-sm text-red-700">{err}</div>}
      {!st ? <Spinner /> : !rows.length ? <EmptyState title="ยังไม่มีรายชื่อกลุ่มเป้าหมาย" hint="ให้เครื่อง JHCIS รัน iron-targets.bat เพื่อส่งรายชื่อหญิง 13–45 ปีรายหมู่บ้าน" /> : (<>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[['เป้าหมายทั้งหมด', sum.t, '👩', 'from-pink-50 to-rose-50 text-rose-800'], ['ทำแล้ว', sum.d, '✅', 'from-emerald-50 to-teal-50 text-emerald-800'], ['ยังไม่ทำ', sum.t - sum.d, '💗', 'from-amber-50 to-orange-50 text-orange-800'], ['ความครอบคลุม', `${pct}%`, '🌸', 'from-fuchsia-50 to-pink-50 text-fuchsia-800']].map(([t, n, e, c]) => (
            <div key={t} className={`rounded-2xl bg-gradient-to-br ${c} p-4 shadow-sm ring-1 ring-black/5`}><div className="text-2xl">{e}</div><div className="text-3xl font-extrabold">{n}</div><div className="text-xs font-medium opacity-80">{t}</div></div>))}
        </div>
        <Bar pct={pct} />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {rows.map(([no, c]) => { const d = c.jh + c.appOnly; const p = c.total ? Math.round((d / c.total) * 100) : 0; const T = VTONE[Number(no) % VTONE.length]; return (
            <div key={no} className={`overflow-hidden rounded-3xl bg-white shadow-md ring-1 ${T.ring} transition hover:-translate-y-0.5 hover:shadow-lg`}>
              <div className={`flex items-center gap-3 bg-gradient-to-r ${T.head} px-4 py-3`}>
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-white/80 text-3xl shadow-sm">{T.emoji}</span>
                <div className="min-w-0 flex-1"><div className={`text-xs font-bold ${T.sub}`}>หมู่ที่ {no}</div><div className={`truncate text-lg font-extrabold ${T.txt}`}>{vName(no) || `หมู่ ${no}`}</div></div>
                <Ring pct={p} stroke={T.stroke} txt={T.txt} />
              </div>
              <div className="space-y-3 p-4">
                <div className="h-2.5 overflow-hidden rounded-full bg-slate-100"><div className={`h-full rounded-full bg-gradient-to-r ${T.bar} transition-all`} style={{ width: `${Math.min(100, p)}%`, minWidth: d ? '6px' : 0 }} /></div>
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-xl bg-slate-50 py-2"><div className="text-[11px] font-semibold text-slate-500">🎯 เป้าหมาย</div><div className="text-xl font-extrabold tabular-nums text-slate-800">{c.total}</div></div>
                  <div className="rounded-xl bg-emerald-50 py-2"><div className="text-[11px] font-semibold text-emerald-700">✅ ทำแล้ว</div><div className="text-xl font-extrabold tabular-nums text-emerald-700">{d}</div></div>
                  <div className="rounded-xl bg-rose-50 py-2"><div className="text-[11px] font-semibold text-rose-700">⏳ ยังไม่ทำ</div><div className="text-xl font-extrabold tabular-nums text-rose-700">{c.total - d}</div></div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button className="rounded-xl bg-emerald-50 px-2 py-2 text-xs font-bold text-emerald-800 ring-1 ring-emerald-200 transition hover:bg-emerald-100" onClick={() => setVl({ no, tab: 'recv' })}>✅ รับยาแล้ว ({d})</button>
                  <button className="rounded-xl bg-rose-50 px-2 py-2 text-xs font-bold text-rose-800 ring-1 ring-rose-200 transition hover:bg-rose-100" onClick={() => setVl({ no, tab: 'rem' })}>⏳ ยังไม่รับ ({c.total - d})</button>
                </div>
                <button className={`w-full rounded-xl bg-gradient-to-r ${T.btn} px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:brightness-105`} onClick={() => goRecord(no)}>📋 ดูรายชื่อ / บันทึก</button>
              </div>
            </div>); })}
        </div>
      </>)}
      {printOpen && <PrintForms only={['iron']} records={rows || []} onClose={() => setPrintOpen(false)} />}
      {qrOpen && <QrModal villages={villages} onClose={() => setQrOpen(false)} />}
      {vl && <IronVillageList no={vl.no} name={vName(vl.no)} initTab={vl.tab} onClose={() => setVl(null)} />}
    </div>
  );
}

// บันทึก: เลือกหมู่บ้าน → รายชื่อ "ยังไม่ทำ / ทำแล้ว" + ค้นหาชื่อ → กดชื่อเพื่อบันทึก
function RecordTab({ st, load, villages, v, setV, onPick, onManual }) {
  const [sub, setSub] = useState('todo'); const [q, setQ] = useState('');
  const vs = Object.keys(st?.villages || {}).sort((a, b) => Number(a) - Number(b));
  const vName = (no) => (villages || []).find((x) => x.no === String(no))?.name || '';
  useEffect(() => { if (v) load(v); /* eslint-disable-next-line */ }, [v]);
  const all = st?.people || []; const todo = all.filter((p) => !p.status); const done = all.filter((p) => p.status);
  const shown = useMemo(() => { const base = sub === 'todo' ? todo : done; const t = q.trim(); if (!t) return base; const dg = t.replace(/\D/g, ''); if (/^\d/.test(t)) return base.filter((p) => String(p.hno || '').includes(t) || (dg.length >= 4 && String(p.cid || '').includes(dg))); return searchPeople(base, t, (p) => p.name, 80); }, [all, sub, q]); // eslint-disable-line
  const exportList = () => exportXlsx(all.map((p, i) => ({ 'ลำดับ': i + 1, 'ชื่อ-สกุล': p.name, 'อายุ': ageOf(p.birth), 'บ้านเลขที่': p.hno, 'เลขบัตร (ปิดบัง)': p.mask, 'สถานะ': STAT[p.status][0] })), `หมู่${v}`, `สาวไทยแก้มแดง_หมู่${v}_${vName(v)}`);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2" role="group" aria-label="เลือกหมู่บ้าน">
        {vs.map((no) => { const c = st.villages[no]; return <button key={no} aria-pressed={v === no} onClick={() => { setV(no); setQ(''); }} className={`rounded-full px-3 py-1.5 text-sm font-semibold ring-1 transition ${v === no ? 'bg-rose-500 text-white ring-rose-500' : 'bg-white text-slate-700 ring-slate-200 hover:bg-rose-50'}`}>หมู่ {no}<span className="ml-1 text-xs opacity-80">{c.total - c.jh - c.appOnly}/{c.total}</span></button>; })}
      </div>
      {!v ? <div className="rounded-2xl bg-rose-50 p-6 text-center text-sm text-rose-800">👆 เลือกหมู่บ้านด้านบนเพื่อดูรายชื่อ — ตัวเลขคือ ยังไม่ทำ/เป้าหมาย</div> : (
        <div className="space-y-3 rounded-2xl bg-white p-3 shadow-sm ring-1 ring-rose-100">
          <div className="flex flex-wrap items-center gap-2"><b className="text-slate-800">🏡 หมู่ {v} {vName(v)}</b>
            <button className={`${BTN_O} ml-auto !py-1.5 text-xs`} onClick={exportList} disabled={!all.length}><FileSpreadsheet className="h-4 w-4" /> ส่งออก Excel</button>
            <button className={`${BTN_O} !py-1.5 text-xs`} onClick={onManual}><Plus className="h-4 w-4" /> นอกรายชื่อ (กรอกเอง)</button></div>
          <div className="flex gap-2" role="tablist">
            {[['todo', `💗 ยังไม่ทำ (${todo.length})`], ['done', `✅ ทำแล้ว (${done.length})`]].map(([k, t]) => <button key={k} role="tab" aria-selected={sub === k} onClick={() => setSub(k)} className={`flex-1 rounded-xl px-3 py-2 text-sm font-semibold ${sub === k ? (k === 'todo' ? 'bg-rose-500 text-white' : 'bg-emerald-500 text-white') : 'bg-slate-100 text-slate-600'}`}>{t}</button>)}
          </div>
          <div className="relative"><input className="input w-full" placeholder="ค้นหาชื่อ-สกุล หรือบ้านเลขที่" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" aria-label="ค้นหารายชื่อ" /></div>
          {!st?.people ? <Spinner /> : !shown.length ? <div className="rounded-xl bg-slate-50 p-4 text-center text-sm text-slate-500">{all.length ? 'ไม่พบรายชื่อตามเงื่อนไข' : 'ยังไม่มีรายชื่อของหมู่นี้'}</div> : (
            <ul className="divide-y">{shown.slice(0, 200).map((p) => { const [t, c] = STAT[p.status]; return (
              <li key={p.id}>
                <button type="button" disabled={!!p.status} onClick={() => onPick(p)} className={`flex w-full items-center gap-3 py-2.5 text-left ${p.status ? 'cursor-default' : 'active:bg-rose-50'}`}>
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-pink-100 text-lg">{p.status ? '✅' : '👩'}</span>
                  <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{p.name}</span><span className="block text-xs text-slate-500">อายุ {ageOf(p.birth)} ปี · บ้านเลขที่ {p.hno || '-'} · {p.mask || 'ไม่มีเลขบัตร'}</span></span>
                  <Badge className={c}>{t}</Badge>{!p.status && <span className="rounded-lg bg-rose-500 px-2.5 py-1 text-xs font-semibold text-white">บันทึก</span>}
                </button></li>); })}</ul>)}
          {shown.length > 200 && <div className="text-center text-xs text-slate-500">แสดง 200 รายแรก — พิมพ์ชื่อเพื่อกรอง</div>}
        </div>)}
    </div>
  );
}


// ปุ่ม/กลุ่มปุ่มแถบเครื่องมือ (มีเลขลำดับกำกับ เหมือนหน้าคัดกรอง NCD)
const TB = ({ n, cls, onClick, children }) => <button type="button" onClick={onClick} className={`inline-flex items-center gap-2 whitespace-nowrap rounded-xl bg-gradient-to-br ${cls} px-4 py-2.5 text-sm font-bold shadow-md transition hover:-translate-y-0.5 hover:shadow-lg`}><span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-white text-xs font-extrabold text-slate-800 shadow ring-1 ring-black/10">{n}</span>{children}</button>;
const Grp = ({ title, c, children }) => <div className={`min-w-[15rem] max-w-full rounded-2xl bg-white p-3 shadow-sm ring-1 ${c[0]}`}><div className={`mb-2 flex items-center gap-2 text-sm font-extrabold ${c[1]}`}><span className={`h-4 w-1.5 rounded-full ${c[2]}`} />{title}</div><div className="flex flex-col items-stretch gap-2 [&>*]:w-full [&_a.btn]:w-full [&_a.btn]:justify-start [&>button]:justify-start">{children}</div></div>;

export default function IronProgram() {
  const villages = useVillages(); const { st, err, busy, load } = useStatus();
  const [rows, setRows] = useState(null); const [form, setForm] = useState(null); const [del, setDel] = useState(null); const [q, setQ] = useState(''); const [qbusy, setQbusy] = useState(false); const [msg, setMsg] = useState(''); const [tab, setTab] = useState('overview'); const [v, setV] = useState(''); const [m, setM] = useState('');
  const authenWait = (rows || []).filter((r) => r.authen?.status === 'requested').length; const asmWait = (rows || []).filter((r) => r.source === 'asm' && r.review !== 'approved' && r.jhcis === 'pending').length;
  useEffect(() => onSnapshot(collection(db, 'ncdScreenings'), (s) => setRows(s.docs.map((d) => deriveRow({ id: d.id, ...d.data() })).filter((r) => r.program === 'iron').sort((a, b) => String(b.screenDate).localeCompare(String(a.screenDate)))), () => setRows([])), []);
  const list = useMemo(() => { const t = q.trim(); if (!t) return rows || []; if (/^\d/.test(t)) return (rows || []).filter((r) => String(r.cid || '').includes(t.replace(/\D/g, ''))); return searchPeople(rows || [], t, (r) => r.name, 200); }, [rows, q]);
  // รายการของ อสม. ต้องให้เจ้าหน้าที่ "ตรวจแล้ว" ก่อนจึงเข้าคิวได้ · 2Q ผิดปกติไม่เข้าคิว (ลง JHCIS เอง)
  const sendable = (r) => r.jhcis === 'pending' && !(r.q2a || r.q2b || r.q3) && (r.source !== 'asm' || r.review === 'approved');
  const toQueue = (rows || []).filter(sendable); const waiting = (rows || []).filter((r) => r.source === 'asm' && r.review !== 'approved' && r.jhcis === 'pending').length;
  const staff = useJhcisStaff(); const [scr, setScr] = useState(lastScreener());
  const queueAll = async () => {
    const sp = (staff.list || []).find((x) => x.username === (scr || staff.def));
    setQbusy(true); setMsg('');
    try { for (let i = 0; i < toQueue.length; i += 400) { const b = writeBatch(db); toQueue.slice(i, i + 400).forEach((r) => b.update(doc(db, 'ncdScreenings', r.id), { jhcis: 'queued', queuedAt: serverTimestamp(), ...(sp && !r.screener?.username ? { screener: { username: sp.username, name: sp.name || '', provider: sp.provider || '' } } : {}) })); await b.commit(); }
      if (sp) rememberScreener(sp.username);
      await writeAudit({ action: 'update', module: 'iron-program', label: `ส่งเข้าคิว JHCIS ${toQueue.length} ราย` }); setMsg(`ส่งเข้าคิวแล้ว ${toQueue.length} ราย — ให้เครื่อง JHCIS รัน iron-writeback.bat`); }
    catch (e) { setMsg('ไม่สำเร็จ: ' + (e.code || e.message)); } finally { setQbusy(false); }
  };
  const approve = (r) => updateDoc(doc(db, 'ncdScreenings', r.id), { review: 'approved' });
  const pick = (p) => setForm({ cid: p.cid || '', name: p.name, birthDate: p.birth || '', villageNo: v, houseNo: p.hno || '', last: p.last || '', phone: p.phone || '' });
  const goRecord = (no) => { setV(no); setTab('record'); };
  const TABS = [['overview', '🌸 ภาพรวม / QR อสม.'], ['record', '📝 บันทึก'], ['records', `📋 รายการที่บันทึก / คิว JHCIS${rows ? ` (${rows.length})` : ''}`]];
  return (
    <div className="space-y-4">
      <PageHeader icon={Heart} emoji="🌸" tone="from-rose-500 via-pink-500 to-orange-400" title="โครงการ “สาวไทยแก้มแดง”" subtitle="ผู้หญิงไทยสุขภาพดี “ไร้ภาวะโลหิตจาง” 🩷 · หญิงอายุ 13–45 ปี · ยาเสริมธาตุเหล็ก + โฟลิก · คัดกรอง NCD" />
      <div className="space-y-2">
        <p className="text-xs text-slate-500">ลำดับการใช้งานประจำวัน: กดปุ่มตามหมายเลข ① → ⑩ (แต่ละกลุ่มจัดตามหน้าที่)</p>
        <div className="flex flex-wrap items-start gap-3">
          <Grp title="เตรียมก่อนเริ่มงาน" c={['ring-sky-200', 'text-sky-800', 'bg-sky-500']}>
            <WatchStarter num="①" className="!rounded-xl !px-4 !py-2.5 !text-sm !font-bold whitespace-nowrap" />
            <QmLoginButton className="!rounded-xl !px-4 !py-2.5 !text-sm !font-bold whitespace-nowrap" />
            <TB n="②" cls="from-pink-500 to-rose-500 text-white" onClick={() => setM('qr')}><QrCode className="h-5 w-5" /> ลิงก์ / QR อสม.</TB>
            <TB n="③" cls="bg-white !text-slate-700 ring-1 ring-slate-200" onClick={() => setM('print')}><Printer className="h-4 w-4" /> พิมพ์แบบคัดกรอง อสม.</TB>
          </Grp>
          <Grp title="บันทึกผลคัดกรอง" c={['ring-orange-200', 'text-orange-800', 'bg-orange-500']}>
            <TB n="④" cls="from-amber-400 to-orange-500 text-white" onClick={() => setForm({})}><Plus className="h-5 w-5" /> บันทึกรายใหม่</TB>
            <TB n="⑤" cls="from-teal-500 to-emerald-600 text-white" onClick={() => setM('asm')}><Users className="h-5 w-5" /> รายชื่อ อสม. ประจำวัน{asmWait ? ` (${asmWait})` : ''}</TB>
          </Grp>
          <Grp title="หลังคัดกรอง → ส่งเข้า JHCIS" c={['ring-violet-200', 'text-violet-800', 'bg-violet-500']}>
            <TB n="⑥" cls="from-sky-500 to-blue-600 text-white" onClick={() => setM('authen')}><KeyRound className="h-5 w-5" /> คิวเปิดสิทธิ์ Authen{authenWait ? ` (${authenWait})` : ''}</TB>
            <TB n="⑦" cls="from-violet-500 to-purple-600 text-white" onClick={() => setM('jhcis')}><DatabaseZap className="h-5 w-5" /> นำเข้า JHCIS</TB>
          </Grp>
          <Grp title="รายงาน" c={['ring-emerald-200', 'text-emerald-800', 'bg-emerald-500']}>
            <TB n="⑧" cls="from-emerald-400 to-teal-500 text-white" onClick={() => setM('report')}><FileSpreadsheet className="h-5 w-5" /> รายงานสาวไทยแก้มแดง (วัน/หมู่บ้าน/Excel)</TB>
            <TB n="⑨" cls="bg-white !text-slate-700 ring-1 ring-slate-200" onClick={() => setM('label')}><Tag className="h-4 w-4" /> พิมพ์สลากยา 80×50 มม.</TB>
            <TB n="⑩" cls="bg-white !text-slate-700 ring-1 ring-slate-200" onClick={() => setM('register')}><ClipboardList className="h-4 w-4" /> พิมพ์ทะเบียนรับยา (ลงชื่อ)</TB>
          </Grp>
        </div>
      </div>
      <div role="tablist" className="flex flex-wrap gap-2">
        {TABS.map(([k, t]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`rounded-full px-4 py-2 text-sm font-semibold shadow-sm transition ${tab === k ? 'bg-gradient-to-r from-rose-500 to-pink-500 text-white' : 'bg-white text-slate-700 ring-1 ring-rose-100 hover:bg-rose-50'}`}>{t}</button>)}
      </div>
      {tab === 'overview' && <Overview st={st} err={err} busy={busy} load={load} villages={villages} goRecord={goRecord} />}
      {tab === 'record' && <RecordTab st={st} load={load} villages={villages} v={v} setV={setV} onPick={pick} onManual={() => setForm({ villageNo: v })} />}
      {tab === 'records' && (<>
        <div className="flex flex-wrap items-center gap-2">
          <button className={BTN_P} onClick={() => setForm({})}><Plus className="h-4 w-4" /> บันทึกรายใหม่</button>
          <div className="min-w-56"><ScreenerSelect id="ir-screener" value={scr} onChange={setScr} list={staff.list} err={staff.err} def={staff.def} /></div>
          <ScreenerDefaultButton className={BTN_O} />
          <button className={BTN_O} onClick={queueAll} disabled={qbusy || !toQueue.length}><DatabaseZap className="h-4 w-4" /> นำเข้า JHCIS ({toQueue.length})</button>
          {waiting > 0 && <Badge className="bg-amber-100 text-amber-800">อสม. ส่งมารอตรวจสอบ {waiting}</Badge>}
          <div className="relative ml-auto w-full sm:w-64"><input className="input w-full" placeholder="ค้นหาชื่อ/เลขบัตร" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" /></div>
        </div>
        {msg && <div role="status" className="rounded-lg bg-sky-50 p-2 text-sm text-sky-800">{msg}</div>}
        {rows === null ? <Spinner /> : !list.length ? <EmptyState title="ยังไม่มีรายการ" hint="ไปแท็บ “บันทึก” เลือกรายชื่อ หรือรอ อสม. ส่งผ่าน QR" /> : (
          <div className="space-y-2">{list.map((r) => { const [t, c] = ST[r.jhcis] || ST.pending; return (
            <div key={r.id} className="flex flex-wrap items-center gap-2 rounded-2xl bg-white p-3 text-sm shadow-sm ring-1 ring-rose-100">
              <b>{r.name}</b><span className="text-slate-500">อายุ {r.age} ปี · หมู่ {r.villageNo} · {fmtDate(r.screenDate)}{r.source === 'asm' ? ` · ${r.screenedBy}` : ''}</span>
              <Badge className={c}>{t}</Badge>{(r.q2a || r.q2b || r.q3) && <Badge className="bg-amber-100 text-amber-800">2Q ผิดปกติ — ลง JHCIS เอง</Badge>}
              {r.source === 'asm' && r.review !== 'approved' && r.jhcis === 'pending' && <button className={`${BTN_O} !py-1 text-xs`} onClick={() => approve(r)}><BadgeCheck className="h-4 w-4" /> ตรวจแล้ว</button>}
              {r.jhcis === 'done' && r.jhcisVisitno && <span className="text-xs text-slate-500">visitno {r.jhcisVisitno}</span>}
              {r.jhcisError && <span className="w-full text-xs text-red-700">{r.jhcisError}</span>}
              <button className="ml-auto text-slate-600" aria-label="พิมพ์แบบคัดกรองของรายนี้" title="พิมพ์แบบคัดกรอง (ข้อมูลของรายนี้)" onClick={() => printOne(r)}><Printer className="h-4 w-4" /></button>
              {r.jhcis !== 'done' && <button className="text-red-600" aria-label="ลบ" onClick={() => setDel(r)}><Trash2 className="h-4 w-4" /></button>}
            </div>); })}</div>)}
      </>)}
      {m === 'qr' && <QrModal villages={villages} onClose={() => setM('')} />}
      {m === 'print' && <PrintForms only={['iron']} records={rows || []} onClose={() => setM('')} />}
      {m === 'asm' && <AsmDaily rows={rows || []} onClose={() => setM('')} />}
      {m === 'authen' && <AuthenQueue rows={rows || []} onClose={() => setM('')} onImport={() => setM('jhcis')} />}
      {m === 'jhcis' && <JhcisModal defaultName="สุกัญญา สมสวัสดิ์" rows={rows || []} onClose={() => setM('')} onAuthen={() => setM('authen')} />}
      {m === 'register' && <IronRegister villages={villages} onClose={() => setM('')} />}
      {m === 'label' && <IronLabel onClose={() => setM('')} />}
      {m === 'report' && <IronReport rows={rows || []} villages={villages} initDay onClose={() => setM('')} />}
      {form && <IronForm villages={villages} init={form} onClose={() => setForm(null)} onSaved={() => { setForm(null); load(v); }} />}
      {del && <ConfirmDialog message={`${del.name} — ลบแล้วกู้คืนไม่ได้`} onCancel={() => setDel(null)} onConfirm={async () => { await deleteDoc(doc(db, 'ncdScreenings', del.id)); await writeAudit({ action: 'delete', module: 'iron-program', label: del.name }); setDel(null); load(v); }} />}
    </div>
  );
}
