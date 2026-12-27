// ทะเบียนลงชื่อปฏิบัติงาน อสม. — สร้างแผ่นลงชื่อตามกิจกรรม/งาน (วันที่ เวลา) พร้อมปกรายงาน โลโก้ และจัดขนาดตัวอักษรให้พอดี A4 อัตโนมัติ
import { useEffect, useMemo, useRef, useState } from 'react';
import { addDoc, collection, deleteDoc, doc, onSnapshot, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { Copy, ImagePlus, Loader2, Pencil, Plus, Printer, Trash2, ClipboardSignature } from 'lucide-react';
import { db } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { canWrite } from '../lib/roles';
import { todayStr } from '../lib/thai';
import { fullName } from '../lib/people';
import { writeAudit } from '../lib/audit';
import { VILLAGES } from '../config/villages';
import { dateRangeText, daysOf, MAX_DAYS, openVhvSignPrint } from '../lib/vhvSignPrint';
import ThaiDateInput from '../components/ThaiDateInput';
import logoUrl from '../assets/logo.png';
import { EmptyState, ErrorState, Modal, Spinner, Toast } from '../components/ui';
import { PageHeader } from '../components/Logo';

const DEFAULT_ORG = 'รพ.สต.บ้านหนองสนม';
const NEW = () => ({ subCol: true, split: true, title: '', place: '', orgName: DEFAULT_ORG, dateStart: todayStr(), dateEnd: todayStr(), timeStart: '08:30', timeEnd: '16:30', scope: 'all', excl: [], blankRows: 3, logoIds: ['default'], note: '', approver: '' });
const mooNum = (m) => { const n = parseInt(String(m ?? '').replace(/\D/g, ''), 10); return Number.isFinite(n) ? n : 999; };
const absLogo = () => { try { return new URL(logoUrl, window.location.href).href; } catch { return logoUrl; } };

// ย่อรูปโลโก้ก่อนเก็บ (เอกสาร Firestore จำกัด 1 MB)
function shrinkImage(file, max = 480) {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onerror = () => reject(new Error('อ่านไฟล์ไม่สำเร็จ'));
    fr.onload = () => {
      const im = new Image();
      im.onerror = () => reject(new Error('ไฟล์นี้ไม่ใช่รูปภาพที่ใช้ได้'));
      im.onload = () => {
        const k = Math.min(1, max / Math.max(im.width, im.height)); const c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(im.width * k)); c.height = Math.max(1, Math.round(im.height * k));
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
        let out = c.toDataURL('image/png');
        if (out.length > 260000) { const g = c.getContext('2d'); g.globalCompositeOperation = 'destination-over'; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); out = c.toDataURL('image/jpeg', 0.85); }
        resolve(out);
      };
      im.src = fr.result;
    };
    fr.readAsDataURL(file);
  });
}

// อยู่นอกคอมโพเนนต์ฟอร์ม เพื่อไม่ให้ถูกสร้างใหม่ทุกครั้งที่พิมพ์ (ไม่เช่นนั้นเคอร์เซอร์หลุดทุกตัวอักษร)
const L = ({ children, t }) => <label className="block"><span className="mb-1 block text-sm font-semibold text-slate-700">{t}</span>{children}</label>;

export default function VhvSignIn() {
  const { profile } = useAuth(); const writable = canWrite(profile.role, 'vhv-signin');
  const [sheets, setSheets] = useState(null); const [vhv, setVhv] = useState(null); const [logos, setLogos] = useState([]);
  const [error, setError] = useState(''); const [toast, setToast] = useState(null); const [modal, setModal] = useState(null);
  const say = (t) => { setToast(t); setTimeout(() => setToast(null), 4000); };
  useEffect(() => {
    const err = (e) => setError(e.code === 'permission-denied' ? 'ไม่มีสิทธิ์อ่านข้อมูล (ผู้ดูแลระบบต้องเผยแพร่กฎฐานข้อมูลชุดใหม่ใน Firebase)' : e.message);
    const u1 = onSnapshot(collection(db, 'vhvSignSheets'), (s) => setSheets(s.docs.map((d) => ({ id: d.id, ...d.data() }))), err);
    const u2 = onSnapshot(collection(db, 'reg-vhv'), (s) => setVhv(s.docs.map((d) => ({ id: d.id, ...d.data() }))), err);
    const u3 = onSnapshot(doc(db, 'vhvSignConfig', 'main'), (s) => setLogos(s.exists() ? s.data().logos || [] : []), () => {});
    return () => { u1(); u2(); u3(); };
  }, []);
  const roster = useMemo(() => (vhv || []).filter((u) => !String(u.vhvStatus || '').startsWith('พ้น') && String(u.status || '') !== 'เสียชีวิต' && String(u.status || '') !== 'ย้ายออก')
    .map((u) => ({ id: u.id, name: fullName(u), moo: String(u.moo ?? '').trim() })).filter((u) => u.name)
    .sort((a, b) => mooNum(a.moo) - mooNum(b.moo) || a.name.localeCompare(b.name, 'th')), [vhv]);

  const inScope = (sh, u) => sh.scope === 'all' || (sh.scope === 'multi' ? (sh.moos || []).map(String).includes(String(u.moo)) : String(u.moo) === String(sh.scope));
  const namesOf = (sh) => (sh.scope === 'blank' ? [] : roster.filter((u) => inScope(sh, u) && !(sh.excl || []).includes(u.id)));
  const logoData = (sh) => (sh.logoIds || []).map((id) => (id === 'default' ? absLogo() : logos.find((l) => l.id === id)?.data)).filter(Boolean);
  const print = (sh) => openVhvSignPrint({ ...sh, split: sh.scope === 'multi' ? true : sh.split, names: namesOf(sh), logos: logoData(sh), vnames: Object.fromEntries(VILLAGES.map((v) => [String(v.no), v.name])) });

  const save = async (form, id) => {
    const data = { ...form, updatedAt: serverTimestamp() };
    if (id) { await updateDoc(doc(db, 'vhvSignSheets', id), data); writeAudit({ action: 'update', module: 'vhv-signin', docId: id, label: `แก้ไขทะเบียนลงชื่อ ${form.title}` }).catch(() => {}); return id; }
    const r = await addDoc(collection(db, 'vhvSignSheets'), { ...data, createdAt: serverTimestamp(), createdBy: profile.email || '' });
    writeAudit({ action: 'create', module: 'vhv-signin', docId: r.id, label: `สร้างทะเบียนลงชื่อ ${form.title}` }).catch(() => {}); return r.id;
  };
  const del = async (sh) => { if (!window.confirm(`ลบทะเบียนลงชื่อ "${sh.title}" ?`)) return; try { await deleteDoc(doc(db, 'vhvSignSheets', sh.id)); writeAudit({ action: 'delete', module: 'vhv-signin', docId: sh.id, label: `ลบทะเบียนลงชื่อ ${sh.title}` }).catch(() => {}); } catch (e) { say({ type: 'error', text: e.message }); } };

  if (error) return <ErrorState message={error} />;
  if (!sheets || !vhv) return <Spinner />;
  const list = [...sheets].sort((a, b) => String(b.dateStart || '').localeCompare(String(a.dateStart || '')));
  return (
    <div>
      <PageHeader icon={ClipboardSignature} emoji="✍️" title="ทะเบียนลงชื่อปฏิบัติงาน อสม." subtitle="สร้างแผ่นลงชื่อตามกิจกรรม/งาน พร้อมปกรายงาน โลโก้ และขนาดตัวอักษรพอดี A4 อัตโนมัติ" tone="from-emerald-700 via-green-600 to-lime-500" />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {writable && <button className="btn btn-primary" onClick={() => setModal({ form: NEW() })}><Plus className="h-4 w-4" /> สร้างทะเบียนลงชื่อใหม่</button>}
        {writable && <button className="btn btn-outline" onClick={() => setModal({ logos: true })}><ImagePlus className="h-4 w-4" /> จัดการโลโก้ ({logos.length})</button>}
        <span className="text-sm text-slate-500">รายชื่อ อสม. ดึงจากทะเบียน อสม. ที่ยังปฏิบัติงาน ({roster.length} คน)</span>
      </div>
      {!list.length ? <EmptyState title="ยังไม่มีทะเบียนลงชื่อ" hint="กด “สร้างทะเบียนลงชื่อใหม่” เพื่อพิมพ์ชื่อกิจกรรม วันที่ เวลา แล้วพิมพ์แผ่นลงชื่อให้ อสม." /> : (
        <div className="grid gap-3 md:grid-cols-2">
          {list.map((sh) => { const n = namesOf(sh).length; const d = daysOf(sh.dateStart, sh.dateEnd).length; return (
            <div key={sh.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="text-lg font-bold text-slate-800">{sh.title}</div>
              <div className="mt-0.5 text-sm text-slate-600">{dateRangeText(sh.dateStart, sh.dateEnd)}{sh.timeStart ? ` · ${sh.timeStart}–${sh.timeEnd || ''} น.` : ''}</div>
              {sh.place && <div className="text-sm text-slate-500">📍 {sh.place}</div>}
              <div className="mt-1 text-xs text-slate-500">{sh.scope === 'blank' ? 'เว้นว่างให้เขียนชื่อเอง' : sh.scope === 'multi' ? `อสม. หมู่ที่ ${(sh.moos || []).join(', ')} (แยกรายหมู่)` : sh.scope === 'all' ? `อสม. ทุกหมู่บ้าน${sh.split ? ' (แยกรายหมู่)' : ''}` : `อสม. หมู่ที่ ${sh.scope}`} · {n} ชื่อ + เว้นว่าง {sh.blankRows || 0} แถว · {d} วัน</div>
              <div className="mt-3 flex flex-wrap gap-2">
                <button className="btn btn-primary !py-1.5" onClick={() => print(sh)}><Printer className="h-4 w-4" /> พิมพ์ (ปก + แผ่นลงชื่อ)</button>
                {(() => { const ms = [...new Set(namesOf(sh).map((u) => String(u.moo)))].filter(Boolean).sort((a, b) => mooNum(a) - mooNum(b)); return ms.length > 1 ? (
                  <select className="input !w-auto !py-1.5" value="" onChange={(e) => { const v = e.target.value; if (v) print({ ...sh, scope: v, split: false, moos: [] }); }}>
                    <option value="">พิมพ์เฉพาะหมู่…</option>{ms.map((m) => <option key={m} value={m}>หมู่ที่ {m} {VILLAGES.find((v) => String(v.no) === m)?.name || ''}</option>)}</select>) : null; })()}
                {writable && <><button className="btn btn-outline !py-1.5" onClick={() => setModal({ form: { ...NEW(), ...sh }, id: sh.id })}><Pencil className="h-4 w-4" /> แก้ไข</button>
                  <button className="btn btn-outline !py-1.5" onClick={() => setModal({ form: { ...NEW(), ...sh, title: `${sh.title} (สำเนา)` } })}><Copy className="h-4 w-4" /> ทำซ้ำ</button>
                  <button className="text-red-500" onClick={() => del(sh)} aria-label="ลบ"><Trash2 className="h-4 w-4" /></button></>}
              </div>
            </div>); })}
        </div>
      )}
      {modal?.form && <SheetForm init={modal.form} id={modal.id} roster={roster} logos={logos} onClose={() => setModal(null)} onSave={save} onPrint={print} say={say} />}
      {modal?.logos && <LogoManager logos={logos} onClose={() => setModal(null)} say={say} />}
      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}

function SheetForm({ init, id, roster, logos, onClose, onSave, onPrint, say }) {
  const [f, setF] = useState(init); const [busy, setBusy] = useState(false); const [showNames, setShowNames] = useState(false);
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const days = daysOf(f.dateStart, f.dateEnd);
  const scoped = roster.filter((u) => f.scope === 'all' || (f.scope === 'multi' ? (f.moos || []).map(String).includes(String(u.moo)) : String(u.moo) === String(f.scope)));
  const chosen = f.scope === 'blank' ? 0 : scoped.filter((u) => !(f.excl || []).includes(u.id)).length;
  const toggle = (uid) => set('excl', (f.excl || []).includes(uid) ? f.excl.filter((x) => x !== uid) : [...(f.excl || []), uid]);
  const toggleLogo = (lid) => set('logoIds', (f.logoIds || []).includes(lid) ? f.logoIds.filter((x) => x !== lid) : [...(f.logoIds || []), lid]);
  const valid = f.title.trim() && f.dateStart && (!f.dateEnd || f.dateEnd >= f.dateStart) && days.length <= MAX_DAYS;
  const clean = () => ({ title: f.title.trim(), place: (f.place || '').trim(), orgName: (f.orgName || DEFAULT_ORG).trim(), dateStart: f.dateStart, dateEnd: f.dateEnd || f.dateStart, timeStart: f.timeStart || '', timeEnd: f.timeEnd || '', scope: f.scope, moos: f.moos || [], split: !!f.split, subCol: f.subCol !== false, excl: f.excl || [], blankRows: Math.max(0, Math.min(60, Number(f.blankRows) || 0)), logoIds: f.logoIds || [], note: (f.note || '').trim(), approver: (f.approver || '').trim() });
  const saveIt = async (thenPrint) => {
    setBusy(true);
    try { const c = clean(); await onSave(c, id); say({ text: 'บันทึกแล้ว' }); if (thenPrint) onPrint(c); onClose(); } catch (e) { say({ type: 'error', text: e.message || 'บันทึกไม่สำเร็จ' }); } finally { setBusy(false); }
  };
  return (
    <Modal wide title={id ? 'แก้ไขทะเบียนลงชื่อ' : 'สร้างทะเบียนลงชื่อใหม่'} onClose={onClose}
      footer={<><button className="btn btn-outline" onClick={() => onPrint(clean())} disabled={!valid}><Printer className="h-4 w-4" /> ดูตัวอย่าง/พิมพ์ (ไม่บันทึก)</button><button className="btn btn-outline" disabled={!valid || busy} onClick={() => saveIt(false)}>บันทึก</button><button className="btn btn-primary" disabled={!valid || busy} onClick={() => saveIt(true)}>{busy && <Loader2 className="h-4 w-4 animate-spin" />} บันทึกและพิมพ์</button></>}>
      <div className="space-y-3">
        <L t="ชื่อกิจกรรม / งานที่ อสม. ปฏิบัติ *"><textarea className="input" rows={2} placeholder="เช่น ออกหน่วยคัดกรอง NCD เชิงรุก หมู่ที่ 6" value={f.title} onChange={(e) => set('title', e.target.value)} /></L>
        <div className="grid gap-3 sm:grid-cols-2">
          <L t="สถานที่ปฏิบัติงาน (ถ้าเลือกหมู่บ้านแล้วเว้นว่าง ระบบใส่ “บ้าน… หมู่ที่ …” ให้เอง)"><input className="input" value={f.place} onChange={(e) => set('place', e.target.value)} placeholder="เช่น ด่านชุมชนบ้าน (ระบบต่อชื่อหมู่บ้าน/หมู่ที่ให้)" /></L>
          <L t="หน่วยงาน (แสดงบนปก)"><input className="input" value={f.orgName} onChange={(e) => set('orgName', e.target.value)} /></L>
          <L t="ตั้งแต่วันที่ *"><ThaiDateInput value={f.dateStart} onChange={(v) => setF((x) => ({ ...x, dateStart: v, dateEnd: !x.dateEnd || x.dateEnd < v ? v : x.dateEnd }))} yearsBack={2} yearsForward={3} /></L>
          <L t="ถึงวันที่"><ThaiDateInput value={f.dateEnd} min={f.dateStart} onChange={(v) => set('dateEnd', v)} yearsBack={2} yearsForward={3} /></L>
          <L t="เวลาเริ่ม"><input type="time" className="input" value={f.timeStart} onChange={(e) => set('timeStart', e.target.value)} /></L>
          <L t="ถึงเวลา"><input type="time" className="input" value={f.timeEnd} onChange={(e) => set('timeEnd', e.target.value)} /></L>
        </div>
        {days.length > MAX_DAYS - 1 && <p className="text-sm text-red-600">ช่วงวันที่ยาวเกิน {MAX_DAYS} วัน กรุณาแบ่งเป็นหลายทะเบียน</p>}
        <p className="text-xs text-slate-500">ระบบสร้างช่องลงชื่อ “แยกรายวัน” ให้ {days.length || 1} วัน (1–3 วันพิมพ์แนวตั้ง · 4 วันขึ้นไปพิมพ์แนวนอน)</p>

        <div className="rounded-xl border border-slate-200 p-3">
          <div className="mb-2 text-sm font-bold text-slate-700">รายชื่อผู้ลงชื่อ</div>
          <div className="grid gap-3 sm:grid-cols-2">
            <L t="เลือกกลุ่ม อสม."><select className="input" value={f.scope} onChange={(e) => { set('scope', e.target.value); set('excl', []); }}>
              <option value="all">อสม. ทุกหมู่บ้าน ({roster.length} คน)</option>
              {VILLAGES.filter((v) => v.no > 0).map((v) => <option key={v.no} value={String(v.no)}>หมู่ที่ {v.no} {v.name} ({roster.filter((u) => String(u.moo) === String(v.no)).length} คน)</option>)}
              <option value="multi">เลือกหลายหมู่บ้าน (พิมพ์แยกรายหมู่)</option>
              <option value="blank">ไม่ใส่ชื่อ (เว้นว่างให้เขียนเอง)</option></select></L>
            <L t="แถวว่างเพิ่มท้ายรายชื่อ (ระบบเติมต่อให้เต็มหน้าสุดท้ายของแต่ละหมู่อัตโนมัติอยู่แล้ว)"><input type="number" min={0} max={60} className="input" value={f.blankRows} onChange={(e) => set('blankRows', e.target.value)} /></L>
          </div>
          {f.scope === 'multi' && <div className="mt-2 grid grid-cols-2 gap-1 rounded-lg border bg-slate-50 p-2 text-sm sm:grid-cols-3">{VILLAGES.filter((v) => v.no > 0).map((v) => <label key={v.no} className="flex items-center gap-2"><input type="checkbox" checked={(f.moos || []).map(String).includes(String(v.no))} onChange={() => set('moos', (f.moos || []).map(String).includes(String(v.no)) ? f.moos.filter((x) => String(x) !== String(v.no)) : [...(f.moos || []), String(v.no)])} /> หมู่ {v.no} {v.name}</label>)}</div>}
          {f.scope === 'all' && <label className="mt-2 flex items-center gap-2 text-sm font-semibold text-slate-700"><input type="checkbox" checked={!!f.split} onChange={(e) => set('split', e.target.checked)} /> พิมพ์แยกแผ่นรายหมู่บ้าน (แต่ละหมู่ขึ้นหน้าใหม่ ลำดับเริ่มที่ 1 และมีแถวว่างท้ายหมู่)</label>}
          <label className="mt-2 flex items-center gap-2 text-sm font-semibold text-slate-700"><input type="checkbox" checked={f.subCol !== false} onChange={(e) => set('subCol', e.target.checked)} /> มีส่วน “ผู้ปฏิบัติงานแทน” ต่อท้ายรายชื่อ (บรรทัดว่างให้เขียนชื่อ กรณี อสม. ตัวจริงไม่มา)</label>
          {f.scope !== 'blank' && <>
            <button type="button" className="mt-2 text-sm font-semibold text-emerald-700 underline" onClick={() => setShowNames((v) => !v)}>{showNames ? 'ซ่อนรายชื่อ' : `เลือก/ตัดรายชื่อรายคน (ใช้ ${chosen} จาก ${scoped.length} คน)`}</button>
            {showNames && <div className="mt-2 max-h-56 overflow-y-auto rounded-lg border bg-slate-50 p-2 text-sm">
              <div className="mb-1 flex gap-3"><button type="button" className="text-emerald-700 underline" onClick={() => set('excl', [])}>เลือกทั้งหมด</button><button type="button" className="text-slate-600 underline" onClick={() => set('excl', scoped.map((u) => u.id))}>ไม่เลือกเลย</button></div>
              {scoped.map((u) => <label key={u.id} className="flex items-center gap-2 py-0.5"><input type="checkbox" checked={!(f.excl || []).includes(u.id)} onChange={() => toggle(u.id)} /><span>{u.name}</span><span className="text-xs text-slate-400">ม.{u.moo || '-'}</span></label>)}
            </div>}</>}
        </div>

        <div className="rounded-xl border border-slate-200 p-3">
          <div className="mb-2 text-sm font-bold text-slate-700">โลโก้บนปกและหัวกระดาษ</div>
          <div className="flex flex-wrap gap-3">
            <label className="flex items-center gap-2 rounded-lg border p-2 text-sm"><input type="checkbox" checked={(f.logoIds || []).includes('default')} onChange={() => toggleLogo('default')} /><img src={logoUrl} alt="" className="h-9 w-9 object-contain" /> โลโก้ รพ.สต.</label>
            {logos.map((l) => <label key={l.id} className="flex items-center gap-2 rounded-lg border p-2 text-sm"><input type="checkbox" checked={(f.logoIds || []).includes(l.id)} onChange={() => toggleLogo(l.id)} /><img src={l.data} alt="" className="h-9 w-9 object-contain" /> {l.name}</label>)}
          </div>
          <p className="mt-1 text-xs text-slate-500">เพิ่มโลโก้อื่นได้ที่ปุ่ม “จัดการโลโก้” หน้าหลักของเมนูนี้ (เลือกได้หลายโลโก้ เรียงเคียงกัน)</p>
        </div>

        <L t="หมายเหตุบนปก (ถ้ามี)"><textarea className="input" rows={2} value={f.note} onChange={(e) => set('note', e.target.value)} /></L>
        <L t="ชื่อผู้ตรวจสอบ/รับรอง (ถ้ามี จะพิมพ์ช่องลงนามท้ายแผ่นสุดท้าย)"><input className="input" value={f.approver} onChange={(e) => set('approver', e.target.value)} placeholder="เช่น ชื่อ-สกุล ผู้อำนวยการ รพ.สต.บ้านหนองสนม" /></L>
        <p className="rounded-lg bg-emerald-50 p-2 text-xs text-emerald-800">ขนาดตัวอักษรบนปกและชื่อ-สกุลปรับพอดีกรอบอัตโนมัติ · ความสูงแถวคำนวณจากจำนวนรายชื่อให้เต็มหน้า A4 พอดี (ขั้นต่ำ 10 มม. เพื่อเซ็นชื่อได้สะดวก)</p>
      </div>
    </Modal>
  );
}

function LogoManager({ logos, onClose, say }) {
  const ref = useRef(null); const [busy, setBusy] = useState(false); const [name, setName] = useState('');
  const persist = async (next) => { await setDoc(doc(db, 'vhvSignConfig', 'main'), { logos: next, updatedAt: serverTimestamp() }, { merge: true }); };
  const onFile = async (e) => {
    const file = e.target.files?.[0]; e.target.value = ''; if (!file) return;
    if (logos.length >= 6) { say({ type: 'error', text: 'เก็บโลโก้ได้สูงสุด 6 รูป กรุณาลบรูปเดิมก่อน' }); return; }
    setBusy(true);
    try { const data = await shrinkImage(file); await persist([...logos, { id: `l${Date.now().toString(36)}`, name: name.trim() || file.name.replace(/\.[^.]+$/, '').slice(0, 24), data }]); setName(''); say({ text: 'เพิ่มโลโก้แล้ว' }); } catch (err) { say({ type: 'error', text: err.message }); } finally { setBusy(false); }
  };
  const rm = async (l) => { if (!window.confirm(`ลบโลโก้ "${l.name}" ?`)) return; try { await persist(logos.filter((x) => x.id !== l.id)); } catch (err) { say({ type: 'error', text: err.message }); } };
  return (
    <Modal title="จัดการโลโก้สำหรับปกรายงาน" onClose={onClose} footer={<button className="btn btn-outline" onClick={onClose}>ปิด</button>}>
      <div className="space-y-3">
        <p className="text-sm text-slate-600">เพิ่มโลโก้หน่วยงาน/โครงการ (PNG หรือ JPG) ระบบย่อขนาดให้อัตโนมัติ แล้วเลือกใช้ได้ในแต่ละทะเบียนลงชื่อ · โลโก้ รพ.สต. มีให้เลือกอยู่แล้ว</p>
        <div className="flex flex-wrap items-end gap-2">
          <label className="min-w-[10rem] flex-1"><span className="mb-1 block text-sm font-semibold">ชื่อโลโก้ (ไม่บังคับ)</span><input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="เช่น อบจ.สกลนคร" /></label>
          <button className="btn btn-primary" disabled={busy} onClick={() => ref.current?.click()}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />} เลือกรูปโลโก้</button>
          <input ref={ref} type="file" accept="image/*" className="hidden" onChange={onFile} />
        </div>
        {!logos.length ? <p className="text-sm text-slate-500">ยังไม่มีโลโก้ที่เพิ่มเอง</p> : (
          <ul className="grid gap-2 sm:grid-cols-2">{logos.map((l) => <li key={l.id} className="flex items-center gap-3 rounded-xl border p-2"><img src={l.data} alt="" className="h-14 w-14 object-contain" /><span className="min-w-0 flex-1 truncate text-sm font-semibold">{l.name}</span><button className="text-red-500" onClick={() => rm(l)} aria-label="ลบ"><Trash2 className="h-4 w-4" /></button></li>)}</ul>
        )}
      </div>
    </Modal>
  );
}
