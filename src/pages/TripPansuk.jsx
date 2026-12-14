// งาน "เที่ยวปันสุข สุขใจ ไปกับ อสม. รพ.สต.บ้านหนองสนม" — ผู้เดินทาง · เก็บเงิน/นำส่งเงิน · เช็คชื่อขึ้นรถ · รายงาน · แดชบอร์ด
import { useEffect, useMemo, useState } from 'react';
import { addDoc, collection, deleteDoc, doc, onSnapshot, serverTimestamp, setDoc, updateDoc, writeBatch } from 'firebase/firestore';
import { Banknote, Bus, FileSpreadsheet, LayoutDashboard, Loader2, Plus, Printer, Search, Settings, Trash2, Upload, UserPlus, Users } from 'lucide-react';
import { db } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { canWrite } from '../lib/roles';
import { fmtBaht, fmtDate, todayStr } from '../lib/thai';
import { fullName } from '../lib/people';
import { exportXlsx } from '../lib/exportFile';
import { writeAudit } from '../lib/audit';
import { FUND_VILLAGES, TRIP_DEFAULT, TTYPES, TYPE_GROUP, ageOf, gKey, gLabel, gOrder, isNoFund, openTripPrint, summarizeTrip, tLabel, villageName } from '../lib/trip';
import ThaiDateInput from '../components/ThaiDateInput';
import VhvIdImport from '../components/VhvIdImport';
import { Badge, EmptyState, ErrorState, Modal, Spinner, Toast } from '../components/ui';
import { PageHeader } from '../components/Logo';

const clean = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
const TABS = [['dash', 'แดชบอร์ด', LayoutDashboard], ['people', 'ผู้เดินทาง', Users], ['money', 'เก็บเงิน/นำส่งเงิน', Banknote], ['bus', 'เช็คชื่อขึ้นรถ', Bus], ['report', 'รายงาน', Printer], ['set', 'ตั้งค่าทริป', Settings]];
const sortT = (a, b) => gOrder(gKey(a)) - gOrder(gKey(b)) || String(a.name).localeCompare(String(b.name), 'th');
const bahtI = (n) => Number(n || 0).toLocaleString('th-TH');

function useCol(name, setError) {
  const [rows, setRows] = useState(null);
  useEffect(() => onSnapshot(collection(db, name), (s) => setRows(s.docs.map((d) => ({ id: d.id, ...d.data() }))), (e) => setError(e.code === 'permission-denied' ? 'ไม่มีสิทธิ์อ่านข้อมูลงานนี้ (ผู้ดูแลระบบต้องเผยแพร่กฎฐานข้อมูลชุดใหม่)' : e.message)), [name, setError]);
  return rows;
}

export default function TripPansuk() {
  const { profile } = useAuth(); const writable = canWrite(profile.role, 'trip-pansuk');
  const [tab, setTab] = useState('dash'); const [error, setError] = useState(''); const [toast, setToast] = useState(null);
  const [cfgDoc, setCfgDoc] = useState(undefined);
  const travelers = useCol('tripTravelers', setError); const payments = useCol('tripPayments', setError);
  useEffect(() => onSnapshot(doc(db, 'tripConfig', 'main'), (s) => setCfgDoc(s.exists() ? s.data() : null), (e) => setError(e.message)), []);
  const say = (t) => { setToast(t); setTimeout(() => setToast(null), 4500); };
  const cfg = useMemo(() => ({ ...TRIP_DEFAULT, ...(cfgDoc || {}) }), [cfgDoc]);
  const list = useMemo(() => [...(travelers || [])].sort(sortT), [travelers]);
  const sum = useMemo(() => summarizeTrip(list, payments || [], cfg), [list, payments, cfg]);
  const ctx = { cfg, list, payments: payments || [], sum, writable, say, profile };
  if (error) return <ErrorState message={error} />;
  if (travelers === null || payments === null || cfgDoc === undefined) return <Spinner />;
  return (
    <div>
      <PageHeader icon={Bus} emoji="🚌" title="เที่ยวปันสุข สุขใจ ไปกับ อสม." subtitle={`${cfg.title}${cfg.destination ? ` · ${cfg.destination}` : ''}${cfg.dateStart ? ` · ${fmtDate(cfg.dateStart)}${cfg.dateEnd && cfg.dateEnd !== cfg.dateStart ? ` – ${fmtDate(cfg.dateEnd)}` : ''}` : ''}`} tone="from-sky-700 via-cyan-600 to-emerald-500" />
      <div className="mb-4 flex flex-wrap gap-2">
        {TABS.map(([k, l, Ic]) => (
          <button key={k} onClick={() => setTab(k)} className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-bold ring-1 transition ${tab === k ? 'bg-sky-600 text-white ring-sky-600 shadow' : 'bg-white text-slate-600 ring-slate-200 hover:bg-slate-50'}`}><Ic className="h-4 w-4" />{l}</button>
        ))}
      </div>
      {tab === 'dash' && <Dash {...ctx} />}
      {tab === 'people' && <People {...ctx} />}
      {tab === 'money' && <Money {...ctx} />}
      {tab === 'bus' && <BusTab {...ctx} />}
      {tab === 'report' && <Reports {...ctx} />}
      {tab === 'set' && <SetTab {...ctx} />}
      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}

const Tile = ({ label, value, sub, tone }) => (
  <div className={`rounded-2xl p-4 ring-1 ${tone}`}><div className="text-xs font-semibold opacity-80">{label}</div><div className="mt-1 text-2xl font-extrabold">{value}</div>{sub && <div className="mt-0.5 text-xs opacity-80">{sub}</div>}</div>
);
const Bar = ({ v, max, cls = 'bg-sky-500' }) => <div className="h-2.5 w-full rounded-full bg-slate-100"><div className={`h-2.5 rounded-full ${cls}`} style={{ width: `${max ? Math.min(100, (v / max) * 100) : 0}%` }} /></div>;

function Dash({ cfg, list, sum, payments }) {
  const T = sum.total; const vhv = list.filter((t) => t.group === 'vhv').length; const staff = list.filter((t) => t.group === 'staff').length; const other = list.length - vhv - staff;
  const maxC = Math.max(1, ...sum.rows.map((g) => g.count)); const fundV = sum.rows.filter((g) => !isNoFund(g.key));
  const fundDone = fundV.filter((g) => g.fundReceived >= g.fundExpected && g.fundExpected > 0).length;
  const seats = (cfg.buses || []).reduce((a, b) => a + (Number(b.seats) || 0), 0);
  return (
    <div className="space-y-5">
      <section>
        <h2 className="mb-2 text-lg font-extrabold text-slate-800">👥 แดชบอร์ดผู้เดินทาง</h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          <Tile label="ผู้เดินทางทั้งหมด" value={`${list.length} คน`} sub={seats ? `ที่นั่งรถ ${seats} · ว่าง ${seats - list.length}` : ''} tone="bg-sky-50 text-sky-800 ring-sky-200" />
          <Tile label="อสม./ผู้ใหญ่บ้าน/ผู้ติดตามหมู่บ้าน" value={`${vhv} คน`} sub={`เทศบาล/อื่น ๆ ${other} คน`} tone="bg-emerald-50 text-emerald-800 ring-emerald-200" />
          <Tile label="เจ้าหน้าที่ รพ.สต." value={`${staff} คน`} tone="bg-violet-50 text-violet-800 ring-violet-200" />
          <Tile label="ข้อมูลประกันครบ (มีเลขบัตร)" value={`${T.insured || 0}/${list.length}`} tone="bg-amber-50 text-amber-800 ring-amber-200" />
          <Tile label="ขึ้นรถแล้ว" value={`${T.boarded || 0}/${list.length}`} tone="bg-rose-50 text-rose-800 ring-rose-200" />
        </div>
        <div className="card mt-3 p-4">
          <div className="mb-2 text-sm font-bold text-slate-700">จำนวนผู้เดินทางแยกตามประเภท</div>
          <div className="flex flex-wrap gap-2">{[...new Set([...TTYPES, 'เจ้าหน้าที่ รพ.สต.'])].map((ty) => { const n = list.filter((t) => tLabel(t) === ty).length; return n ? <span key={ty} className="rounded-full bg-slate-100 px-3 py-1 text-sm font-semibold text-slate-700">{ty} <b className="text-sky-700">{n}</b></span> : null; })}</div>
        </div>
        <div className="card mt-3 p-4">
          <div className="mb-2 text-sm font-bold text-slate-700">จำนวนผู้เดินทางแยกตามกลุ่ม/หมู่บ้าน</div>
          <div className="space-y-2">
            {sum.rows.filter((g) => g.count || !isNoFund(g.key)).map((g) => (
              <div key={g.key} className="grid grid-cols-[minmax(0,13rem)_1fr_4rem] items-center gap-3 text-sm"><span className="truncate font-semibold text-slate-700">{g.label}</span><Bar v={g.count} max={maxC} cls={isNoFund(g.key) ? 'bg-violet-500' : 'bg-emerald-500'} /><span className="text-right font-bold">{g.count} คน</span></div>
            ))}
          </div>
        </div>
      </section>
      <section>
        <h2 className="mb-2 text-lg font-extrabold text-slate-800">💰 แดชบอร์ดการเก็บเงิน/นำส่งเงิน</h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Tile label={`ค่าลงทะเบียน (คนละ ${bahtI(cfg.fee)} บาท) ควรเก็บ`} value={`${bahtI(T.expectedFee)} บาท`} sub={`เก็บแล้ว ${bahtI(T.collected)} · ค้างเก็บ ${bahtI(T.expectedFee - T.collected)}`} tone="bg-sky-50 text-sky-800 ring-sky-200" />
          <Tile label="ค่าลงทะเบียน นำส่งแล้ว" value={`${bahtI(T.remitted)} บาท`} sub={`รอนำส่ง ${bahtI(T.collected - T.remitted)} บาท`} tone="bg-emerald-50 text-emerald-800 ring-emerald-200" />
          <Tile label={`เงินหมู่บ้าน (บ้านละ ${bahtI(cfg.villageFund)} บาท) ต้องส่ง`} value={`${bahtI(fundV.reduce((a, g) => a + g.fundExpected, 0))} บาท`} sub={`ส่งครบ ${fundDone}/${fundV.length} หมู่บ้าน`} tone="bg-amber-50 text-amber-800 ring-amber-200" />
          <Tile label="เงินหมู่บ้าน ส่งแล้ว" value={`${bahtI(fundV.reduce((a, g) => a + g.fundReceived, 0))} บาท`} sub={`ค้างส่ง ${bahtI(fundV.reduce((a, g) => a + Math.max(0, g.fundLeft), 0))} บาท`} tone="bg-rose-50 text-rose-800 ring-rose-200" />
        </div>
        <div className="card mt-3 overflow-x-auto p-2">
          <table className="w-full min-w-[820px] text-sm">
            <thead><tr className="bg-slate-50 text-left text-xs text-slate-600"><th className="p-2">กลุ่ม/หมู่บ้าน</th><th className="p-2 text-center">ผู้เดินทาง</th><th className="p-2 text-right">ควรเก็บ</th><th className="p-2 text-right">เก็บแล้ว</th><th className="p-2 text-right">นำส่งแล้ว</th><th className="p-2 text-right">รอนำส่ง</th><th className="p-2 text-right">เงินหมู่บ้านส่งแล้ว</th><th className="p-2 text-right">ค้างส่ง</th></tr></thead>
            <tbody>
              {sum.rows.map((g) => (
                <tr key={g.key} className="border-t border-slate-100"><td className="p-2 font-semibold">{g.label}</td><td className="p-2 text-center">{g.count}</td><td className="p-2 text-right">{bahtI(g.expectedFee)}</td><td className="p-2 text-right">{bahtI(g.collected)}</td><td className="p-2 text-right text-emerald-700">{bahtI(g.remitted)}</td><td className={`p-2 text-right ${g.toRemit > 0 ? 'font-bold text-amber-700' : ''}`}>{bahtI(g.toRemit)}</td><td className="p-2 text-right">{isNoFund(g.key) ? '-' : bahtI(g.fundReceived)}</td><td className={`p-2 text-right ${g.fundLeft > 0 ? 'font-bold text-red-600' : 'text-emerald-700'}`}>{isNoFund(g.key) ? '-' : g.fundLeft > 0 ? bahtI(g.fundLeft) : 'ครบ'}</td></tr>
              ))}
              <tr className="border-t-2 border-slate-300 bg-slate-50 font-extrabold"><td className="p-2">รวม</td><td className="p-2 text-center">{T.count}</td><td className="p-2 text-right">{bahtI(T.expectedFee)}</td><td className="p-2 text-right">{bahtI(T.collected)}</td><td className="p-2 text-right">{bahtI(T.remitted)}</td><td className="p-2 text-right">{bahtI(T.toRemit)}</td><td className="p-2 text-right">{bahtI(T.fundReceived)}</td><td className="p-2 text-right">{bahtI(Math.max(0, T.fundLeft))}</td></tr>
            </tbody>
          </table>
        </div>
        <div className="mt-2 text-right text-sm font-bold text-slate-700">เงินที่รับนำส่งทั้งหมด {fmtBaht((T.remitted || 0) + (T.fundReceived || 0))} บาท · {payments.length} รายการ</div>
      </section>
    </div>
  );
}

// ---------- ผู้เดินทาง ----------
function People({ list, cfg, writable, say }) {
  const [q, setQ] = useState(''); const [g, setG] = useState(''); const [modal, setModal] = useState(null);
  const keys = [...new Set(list.map(gKey))].sort((a, b) => gOrder(a) - gOrder(b));
  const shown = list.filter((t) => (!g || gKey(t) === g) && (!q.trim() || `${t.name} ${t.phone || ''} ${t.village || ''}`.includes(q.trim())));
  const upd = async (t, patch) => { try { await updateDoc(doc(db, 'tripTravelers', t.id), patch); } catch (e) { say({ type: 'error', text: e.message }); } };
  const del = async (t) => { if (!window.confirm(`ลบ ${t.name} ออกจากรายชื่อผู้เดินทาง?`)) return; try { await deleteDoc(doc(db, 'tripTravelers', t.id)); writeAudit({ action: 'delete', module: 'trip-pansuk', docId: t.id, label: `ลบผู้เดินทาง ${t.name}` }).catch(() => {}); } catch (e) { say({ type: 'error', text: e.message }); } };
  return (
    <div className="space-y-3">
      <div className="card flex flex-wrap items-center gap-2 p-3">
        <div className="relative min-w-[12rem] flex-1"><Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" /><input className="input !pl-10" placeholder="ค้นหาชื่อ/เบอร์/หมู่บ้าน" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <select className="input !w-auto" value={g} onChange={(e) => setG(e.target.value)}><option value="">ทุกกลุ่ม ({list.length})</option>{keys.map((k) => <option key={k} value={k}>{gLabel(k)} ({list.filter((t) => gKey(t) === k).length})</option>)}</select>
        {writable && <><button className="btn btn-outline" onClick={() => setModal('ids')}><Upload className="h-4 w-4" /> นำเข้าเลขบัตรจาก Excel</button><button className="btn btn-primary" onClick={() => setModal('vhv')}><UserPlus className="h-4 w-4" /> เลือก อสม. จากทะเบียน</button><button className="btn btn-outline" onClick={() => setModal('staff')}><Plus className="h-4 w-4" /> เลือกเจ้าหน้าที่</button><button className="btn btn-outline" onClick={() => setModal('manual')}><Plus className="h-4 w-4" /> เพิ่มเอง</button></>}
      </div>
      {!shown.length ? <EmptyState title="ยังไม่มีผู้เดินทาง" hint="กด “เลือก อสม. จากทะเบียน” แล้วติ๊กชื่อ อสม. ที่จะเดินทาง" /> : (
        <div className="card overflow-x-auto p-2">
          <table className="w-full min-w-[860px] text-sm">
            <thead><tr className="bg-slate-50 text-left text-xs text-slate-600"><th className="w-10 p-2">ที่</th><th className="p-2">ชื่อ - สกุล</th><th className="p-2">กลุ่ม</th><th className="p-2">ประเภท</th><th className="p-2">เบอร์โทร</th><th className="p-2 text-center">เลขบัตร</th><th className="p-2 text-center">จ่าย {bahtI(cfg.fee)}</th><th className="w-20 p-2" /></tr></thead>
            <tbody>
              {shown.map((t, i) => (
                <tr key={t.id} className="border-t border-slate-100">
                  <td className="p-2 text-slate-400">{i + 1}</td><td className="p-2 font-semibold">{t.name}</td>
                  <td className="p-2 text-xs"><Badge className={t.group === 'staff' ? 'bg-violet-100 text-violet-700' : t.group === 'other' ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'}>{gLabel(gKey(t))}</Badge></td>
                  <td className="p-2 text-xs">{tLabel(t)}{t.ttype === 'ตัวแทน อสม.' && <div className={t.substituteFor ? 'font-semibold text-sky-700' : 'font-semibold text-red-600'}>{t.substituteFor ? `แทน ${t.substituteFor}` : 'ยังไม่ระบุว่าแทนใคร'}</div>}</td>
                  <td className="p-2">{t.phone || <span className="text-amber-600">ไม่มี</span>}</td>
                  <td className="p-2 text-center">{t.idCard ? <span className="font-mono text-xs">{t.idCard}</span> : <span className="text-amber-600">ไม่มี</span>}</td>
                  <td className="p-2 text-center"><input type="checkbox" className="h-5 w-5" checked={!!t.paid} disabled={!writable} onChange={(e) => upd(t, { paid: e.target.checked, paidAt: e.target.checked ? todayStr() : '' })} /></td>
                  <td className="p-2 text-right whitespace-nowrap">{writable && <><button className="btn btn-outline !px-2 !py-1 text-xs" onClick={() => setModal({ edit: t })}>แก้ไข</button> <button className="text-red-500" onClick={() => del(t)} aria-label="ลบ"><Trash2 className="inline h-4 w-4" /></button></>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {modal === 'vhv' && <PickModal kind="vhv" list={list} onClose={() => setModal(null)} say={say} />}
      {modal === 'ids' && <VhvIdImport onClose={() => setModal(null)} say={say} />}
      {modal === 'staff' && <PickModal kind="staff" list={list} onClose={() => setModal(null)} say={say} />}
      {(modal === 'manual' || modal?.edit) && <EditModal t={modal?.edit} onClose={() => setModal(null)} say={say} />}
    </div>
  );
}

// เลือกจากทะเบียน อสม. (คอลเลกชัน reg-vhv) หรือทำเนียบบุคลากร (users) แล้วติ๊กชื่อ
function PickModal({ kind, list, onClose, say }) {
  const [src, setSrc] = useState(null); const [moo, setMoo] = useState(''); const [q, setQ] = useState(''); const [sel, setSel] = useState(new Set()); const [busy, setBusy] = useState(false);
  useEffect(() => onSnapshot(collection(db, kind === 'vhv' ? 'reg-vhv' : 'users'), (s) => setSrc(s.docs.map((d) => ({ id: d.id, ...d.data() }))), (e) => say({ type: 'error', text: e.message })), [kind, say]);
  const have = useMemo(() => new Set(list.filter((t) => t.group === (kind === 'vhv' ? 'vhv' : 'staff')).map((t) => t.refId)), [list, kind]);
  const rows = useMemo(() => (src || []).filter((r) => (kind === 'vhv' ? r.vhvStatus !== 'พ้นสภาพ (ลาออก/ครบวาระ)' && (r.status || 'มีชีวิตอยู่') === 'มีชีวิตอยู่' : r.role !== 'pending' && r.active !== false))
    .map((r) => ({ id: r.id, name: fullName(r), moo: String(r.moo || '').replace(/\D/g, ''), v: r })).filter((r) => r.name && (!moo || r.moo === moo) && (!q.trim() || `${r.name} ${r.v.phone || ''}`.includes(q.trim())))
    .sort((a, b) => (kind === 'vhv' ? (Number(a.moo) || 99) - (Number(b.moo) || 99) : 0) || a.name.localeCompare(b.name, 'th')), [src, kind, moo, q]);
  const free = rows.filter((r) => !have.has(r.id));
  const tog = (id) => setSel((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const add = async () => {
    const pick = rows.filter((r) => sel.has(r.id) && !have.has(r.id)); if (!pick.length) return; setBusy(true);
    try {
      const b = writeBatch(db);
      pick.forEach((r) => { const v = r.v; b.set(doc(collection(db, 'tripTravelers')), { group: kind, ttype: kind === 'vhv' ? 'โควต้า' : '', substituteFor: '', refId: r.id, name: r.name, idCard: clean(v.idCard), birthday: v.birthday || '', moo: kind === 'vhv' ? r.moo : '', village: kind === 'vhv' ? clean(v.village) || villageName(r.moo) : '', phone: clean(v.phone), position: clean(v.position || v.vhvPosition), paid: false, boarded: false, bus: '', createdAt: serverTimestamp() }); });
      await b.commit(); say({ text: `เพิ่มผู้เดินทาง ${pick.length} คนแล้ว` }); onClose();
    } catch (e) { say({ type: 'error', text: e.message }); setBusy(false); }
  };
  return (
    <Modal title={kind === 'vhv' ? 'เลือก อสม. ที่จะเดินทาง (จากทะเบียนรายชื่อ อสม.)' : 'เลือกเจ้าหน้าที่ รพ.สต. (จากทำเนียบบุคลากร)'} onClose={onClose} wide
      footer={<button className="btn btn-primary w-full" disabled={busy || !sel.size} onClick={add}>{busy && <Loader2 className="h-4 w-4 animate-spin" />} เพิ่มที่เลือก {sel.size} คน</button>}>
      {src === null ? <Spinner /> : (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            {kind === 'vhv' && <select className="input !w-auto" value={moo} onChange={(e) => setMoo(e.target.value)}><option value="">ทุกหมู่บ้าน</option>{FUND_VILLAGES.map((v) => <option key={v.no} value={v.no}>หมู่ {v.no} {v.name}</option>)}</select>}
            <input className="input min-w-[10rem] flex-1" placeholder="ค้นหาชื่อ/เบอร์" value={q} onChange={(e) => setQ(e.target.value)} />
            <button className="btn btn-outline !py-1.5 text-sm" onClick={() => setSel(new Set(free.map((r) => r.id)))}>เลือกทั้งหมดที่แสดง ({free.length})</button>
            <button className="btn btn-outline !py-1.5 text-sm" onClick={() => setSel(new Set())}>ล้าง</button>
          </div>
          {!rows.length && <EmptyState title={kind === 'vhv' ? 'ไม่พบ อสม. ในทะเบียน' : 'ไม่พบบุคลากร'} hint={kind === 'vhv' ? 'เพิ่มรายชื่อได้ที่ งานอาสาสมัครสาธารณสุขประจำหมู่บ้าน (อสม.)' : ''} />}
          {rows.map((r) => { const dis = have.has(r.id); return (
            <label key={r.id} className={`flex cursor-pointer items-center gap-3 rounded-xl border p-2.5 ${dis ? 'border-slate-100 bg-slate-50 opacity-60' : sel.has(r.id) ? 'border-sky-400 bg-sky-50' : 'border-slate-200'}`}>
              <input type="checkbox" className="h-5 w-5" disabled={dis} checked={dis || sel.has(r.id)} onChange={() => tog(r.id)} />
              <div className="min-w-0 flex-1"><div className="font-semibold">{r.name}</div><div className="text-xs text-slate-500">{kind === 'vhv' ? `หมู่ ${r.moo || '-'} ${villageName(r.moo)}` : r.v.position || ''} · {r.v.phone || 'ไม่มีเบอร์โทร'}</div></div>
              {dis && <Badge className="bg-emerald-100 text-emerald-700">เพิ่มแล้ว</Badge>}
            </label>
          ); })}
        </div>
      )}
    </Modal>
  );
}

function EditModal({ t, onClose, say }) {
  const [f, setF] = useState({ group: 'vhv', ttype: 'โควต้า', name: '', moo: '', phone: '', idCard: '', birthday: '', beneficiary: '', beneficiaryPhone: '', substituteFor: '', ...(t || {}) });
  const [busy, setBusy] = useState(false); const [vhvs, setVhvs] = useState([]);
  useEffect(() => onSnapshot(collection(db, 'reg-vhv'), (s) => setVhvs(s.docs.map((d) => ({ id: d.id, ...d.data() }))), () => {}), []);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const tsel = f.group === 'staff' && !f.ttype ? '__staff' : f.ttype;
  const pickType = (v) => (v === '__staff' ? setF({ ...f, ttype: '', group: 'staff', substituteFor: '' }) : setF({ ...f, ttype: v, group: TYPE_GROUP[v] || 'vhv', substituteFor: v === 'ตัวแทน อสม.' ? f.substituteFor : '' }));
  const mooN = clean(f.moo).replace(/\D/g, '');
  const subs = vhvs.filter((v) => (!mooN || String(v.moo || '').replace(/\D/g, '') === mooN) && v.vhvStatus !== 'พ้นสภาพ (ลาออก/ครบวาระ)').map((v) => fullName(v)).filter(Boolean).sort((a, b) => a.localeCompare(b, 'th'));
  const save = async () => {
    if (!clean(f.name)) return say({ type: 'error', text: 'กรุณากรอกชื่อ-สกุล' });
    if (f.idCard && !/^\d{13}$/.test(clean(f.idCard))) return say({ type: 'error', text: 'เลขบัตรประชาชนต้องเป็นตัวเลข 13 หลัก' });
    if (f.ttype === 'ตัวแทน อสม.' && !clean(f.substituteFor)) return say({ type: 'error', text: 'ประเภท “ตัวแทน อสม.” ต้องระบุว่าแทน อสม. คนใด' });
    setBusy(true);
    try {
      const hasMoo = f.group === 'vhv';
      const d = { group: f.group, ttype: f.ttype || '', substituteFor: f.ttype === 'ตัวแทน อสม.' ? clean(f.substituteFor) : '', name: clean(f.name), moo: hasMoo ? mooN : '', village: hasMoo ? villageName(mooN) || f.village || '' : '', phone: clean(f.phone), idCard: clean(f.idCard), birthday: f.birthday || '', beneficiary: clean(f.beneficiary), beneficiaryPhone: clean(f.beneficiaryPhone) };
      if (t) await updateDoc(doc(db, 'tripTravelers', t.id), d); else await addDoc(collection(db, 'tripTravelers'), { ...d, refId: '', paid: false, boarded: false, bus: '', createdAt: serverTimestamp() });
      onClose();
    } catch (e) { say({ type: 'error', text: e.message }); setBusy(false); }
  };
  return (
    <Modal title={t ? 'แก้ไขข้อมูลผู้เดินทาง' : 'เพิ่มผู้เดินทางเอง'} onClose={onClose} footer={<button className="btn btn-primary w-full" disabled={busy} onClick={save}>{busy && <Loader2 className="h-4 w-4 animate-spin" />} บันทึก</button>}>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm font-semibold">ประเภทการเดินทาง<select className="input mt-1" value={tsel} onChange={(e) => pickType(e.target.value)}><option value="__staff">เจ้าหน้าที่ รพ.สต.</option>{TTYPES.map((x) => <option key={x} value={x}>{x}</option>)}</select></label>
        {f.group === 'vhv' && <label className="text-sm font-semibold">หมู่ที่<select className="input mt-1" value={f.moo} onChange={set('moo')}><option value="">เลือก</option>{FUND_VILLAGES.map((v) => <option key={v.no} value={v.no}>หมู่ {v.no} {v.name}</option>)}</select></label>}
        {f.ttype === 'ตัวแทน อสม.' && (
          <label className="text-sm font-semibold sm:col-span-2">แทน อสม. ท่านใด {!mooN && <span className="font-normal text-amber-600">(เลือกหมู่ที่ก่อนเพื่อกรองรายชื่อ)</span>}
            <input className="input mt-1" list="trip-subs" placeholder="เลือกจากรายชื่อ อสม. หรือพิมพ์เอง" value={f.substituteFor} onChange={set('substituteFor')} />
            <datalist id="trip-subs">{subs.map((n) => <option key={n} value={n} />)}</datalist>
          </label>
        )}
        <label className="text-sm font-semibold sm:col-span-2">ชื่อ - สกุล (รวมคำนำหน้า)<input className="input mt-1" value={f.name} onChange={set('name')} /></label>
        <label className="text-sm font-semibold">เบอร์โทรศัพท์<input className="input mt-1" inputMode="tel" value={f.phone} onChange={set('phone')} /></label>
        <label className="text-sm font-semibold">เลขบัตรประชาชน (ใช้ทำประกัน)<input className="input mt-1" inputMode="numeric" maxLength={13} value={f.idCard} onChange={set('idCard')} /></label>
        <div className="text-sm font-semibold">วันเดือนปีเกิด<ThaiDateInput value={f.birthday} onChange={(v) => setF({ ...f, birthday: v })} yearsBack={90} yearsForward={0} className="mt-1" /></div>
        <label className="text-sm font-semibold">ผู้รับผลประโยชน์ประกันภัย<input className="input mt-1" value={f.beneficiary} onChange={set('beneficiary')} /></label>
        <label className="text-sm font-semibold">เบอร์โทรผู้รับผลประโยชน์<input className="input mt-1" inputMode="tel" value={f.beneficiaryPhone} onChange={set('beneficiaryPhone')} /></label>
      </div>
    </Modal>
  );
}

// ---------- เก็บเงิน / นำส่งเงิน ----------
// 2 ประเภท: (1) ค่าลงทะเบียนคนละ fee บาท — ผู้เดินทางจ่ายให้ผู้เก็บ (ติ๊กที่หน้าผู้เดินทาง/ที่นี่) แล้วหมู่บ้านนำส่งยอดรวมให้เจ้าหน้าที่การเงิน
//           (2) เงินหมู่บ้านละ villageFund บาท — หมู่บ้านนำส่งเป็นก้อน ทุกรายการมีเลขที่ใบรับ/ผู้รับเงิน/วันที่ เพื่อตรวจสอบย้อนหลังได้
function Money({ cfg, list, payments, sum, writable, say }) {
  const [form, setForm] = useState(null);
  const payTable = [...payments].sort((a, b) => String(b.date).localeCompare(String(a.date)) || String(b.createdAtMs || 0).localeCompare(String(a.createdAtMs || 0)));
  const markAll = async (key, val) => {
    const ts = list.filter((t) => gKey(t) === key && !!t.paid !== val); if (!ts.length) return;
    try { const b = writeBatch(db); ts.forEach((t) => b.update(doc(db, 'tripTravelers', t.id), { paid: val, paidAt: val ? todayStr() : '' })); await b.commit(); say({ text: `${val ? 'ติ๊กจ่ายแล้ว' : 'ยกเลิกการจ่าย'} ${ts.length} คน` }); } catch (e) { say({ type: 'error', text: e.message }); }
  };
  const delPay = async (p) => { if (!window.confirm(`ลบรายการนำส่งเงิน ${bahtI(p.amount)} บาท (${gLabel(p.kind === 'village' ? String(p.moo) : p.moo || 'staff')})?`)) return; try { await deleteDoc(doc(db, 'tripPayments', p.id)); writeAudit({ action: 'delete', module: 'trip-pansuk', docId: p.id, label: `ลบรายการนำส่งเงิน ${p.amount}` }).catch(() => {}); } catch (e) { say({ type: 'error', text: e.message }); } };
  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-sky-50 p-3 text-sm text-sky-900 ring-1 ring-sky-200">
        <b>วิธีนำส่งเงิน (2 ประเภท)</b>
        <ol className="ml-5 list-decimal">
          <li><b>ค่าลงทะเบียนคนละ {bahtI(cfg.fee)} บาท</b> — ผู้เดินทางจ่ายให้ อสม. ผู้เก็บของหมู่ แล้วติ๊ก “จ่ายแล้ว” ที่นี่หรือหน้าผู้เดินทาง จากนั้นหมู่บ้านรวมยอดมานำส่งเจ้าหน้าที่ กด “+ รับนำส่งค่าลงทะเบียน” (ระบบแสดงยอดที่ควรนำส่ง)</li>
          <li><b>เงินหมู่บ้านละ {bahtI(cfg.villageFund)} บาท</b> — ประธาน อสม./ตัวแทนหมู่บ้านนำส่งเป็นก้อน กด “+ รับเงินหมู่บ้าน” ส่งไม่ครบหรือทยอยส่งได้ (ระบบรวมยอดและแสดงยอดค้างส่ง)</li>
          <li>ทุกครั้งที่รับเงินให้ลงเลขที่ใบรับเงิน/ชื่อผู้รับ เพื่อออกรายงานการเงิน ตรวจสอบย้อนหลังได้</li>
        </ol>
      </div>
      <div className="card overflow-x-auto p-2">
        <table className="w-full min-w-[900px] text-sm">
          <thead><tr className="bg-slate-50 text-left text-xs text-slate-600"><th className="p-2">กลุ่ม/หมู่บ้าน</th><th className="p-2 text-center">ผู้เดินทาง</th><th className="p-2 text-center">จ่ายแล้ว</th><th className="p-2 text-right">เก็บแล้ว</th><th className="p-2 text-right">นำส่งแล้ว</th><th className="p-2 text-right">รอนำส่ง</th><th className="p-2 text-right">เงินหมู่บ้านส่งแล้ว / ต้องส่ง</th>{writable && <th className="p-2" />}</tr></thead>
          <tbody>
            {sum.rows.filter((g) => g.count || !isNoFund(g.key)).map((g) => (
              <tr key={g.key} className="border-t border-slate-100 align-middle">
                <td className="p-2 font-semibold">{g.label}</td><td className="p-2 text-center">{g.count}</td><td className="p-2 text-center">{g.paid}/{g.count}</td><td className="p-2 text-right">{bahtI(g.collected)}</td><td className="p-2 text-right text-emerald-700">{bahtI(g.remitted)}</td>
                <td className={`p-2 text-right ${g.toRemit > 0 ? 'font-bold text-amber-700' : ''}`}>{bahtI(g.toRemit)}</td>
                <td className="p-2 text-right">{isNoFund(g.key) ? '-' : <span className={g.fundLeft > 0 ? 'font-bold text-red-600' : 'font-bold text-emerald-700'}>{bahtI(g.fundReceived)} / {bahtI(g.fundExpected)}{g.fundLeft <= 0 && ' ✓'}</span>}</td>
                {writable && <td className="p-2 text-right"><div className="flex flex-wrap justify-end gap-1">
                  {g.count > 0 && <button className="btn btn-outline !px-2 !py-1 text-xs" onClick={() => markAll(g.key, g.paid < g.count)}>{g.paid < g.count ? 'ติ๊กจ่ายแล้วทั้งกลุ่ม' : 'ยกเลิกติ๊กจ่าย'}</button>}
                  <button className="btn btn-primary !px-2 !py-1 text-xs" onClick={() => setForm({ kind: 'person', moo: g.key, amount: Math.max(0, g.toRemit) })}>+ รับนำส่งค่าลงทะเบียน</button>
                  {!isNoFund(g.key) && <button className="btn btn-outline !px-2 !py-1 text-xs" onClick={() => setForm({ kind: 'village', moo: g.key, amount: Math.max(0, g.fundLeft) })}>+ รับเงินหมู่บ้าน</button>}
                </div></td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="card overflow-x-auto p-2">
        <div className="p-2 text-sm font-bold text-slate-700">ประวัติการรับนำส่งเงิน ({payments.length} รายการ)</div>
        {!payTable.length ? <EmptyState title="ยังไม่มีรายการรับเงิน" /> : (
          <table className="w-full min-w-[720px] text-sm"><thead><tr className="bg-slate-50 text-left text-xs text-slate-600"><th className="p-2">วันที่</th><th className="p-2">ประเภท</th><th className="p-2">กลุ่ม/หมู่บ้าน</th><th className="p-2 text-right">จำนวนเงิน</th><th className="p-2">เลขที่ใบรับเงิน</th><th className="p-2">ผู้นำส่ง</th><th className="p-2">ผู้รับเงิน</th><th className="p-2">หมายเหตุ</th>{writable && <th className="p-2" />}</tr></thead>
            <tbody>{payTable.map((p) => (
              <tr key={p.id} className="border-t border-slate-100"><td className="p-2">{fmtDate(p.date)}</td><td className="p-2">{p.kind === 'village' ? 'เงินหมู่บ้าน' : 'ค่าลงทะเบียน'}</td><td className="p-2">{gLabel(p.kind === 'village' ? String(p.moo || '?') : p.moo || 'staff')}</td><td className="p-2 text-right font-bold">{fmtBaht(p.amount)}</td><td className="p-2">{p.receiptNo || '-'}</td><td className="p-2">{p.payer || '-'}</td><td className="p-2">{p.receiver || '-'}</td><td className="p-2 text-slate-500">{p.note}</td>{writable && <td className="p-2"><button className="text-red-500" onClick={() => delPay(p)} aria-label="ลบ"><Trash2 className="h-4 w-4" /></button></td>}</tr>
            ))}</tbody></table>
        )}
      </div>
      {form && <PayModal init={form} cfg={cfg} onClose={() => setForm(null)} say={say} />}
    </div>
  );
}

function PayModal({ init, cfg, onClose, say }) {
  const { profile } = useAuth();
  const [f, setF] = useState({ date: todayStr(), amount: init.amount || '', receiptNo: '', payer: '', receiver: profile?.name || '', note: '' }); const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const save = async () => {
    const amount = Number(f.amount); if (!(amount > 0)) return say({ type: 'error', text: 'กรุณากรอกจำนวนเงินมากกว่า 0' });
    setBusy(true);
    try {
      const d = await addDoc(collection(db, 'tripPayments'), { kind: init.kind, moo: init.moo === 'staff' ? 'staff' : init.moo, amount, date: f.date, receiptNo: clean(f.receiptNo), payer: clean(f.payer), receiver: clean(f.receiver), note: clean(f.note), createdAt: serverTimestamp(), createdAtMs: String(Date.now()), by: profile?.name || '' });
      writeAudit({ action: 'create', module: 'trip-pansuk', docId: d.id, label: `รับนำส่งเงิน ${amount} (${init.kind})` }).catch(() => {});
      say({ text: `บันทึกรับเงิน ${fmtBaht(amount)} บาทแล้ว` }); onClose();
    } catch (e) { say({ type: 'error', text: e.message }); setBusy(false); }
  };
  return (
    <Modal title={`${init.kind === 'village' ? `รับเงินหมู่บ้าน (บ้านละ ${bahtI(cfg.villageFund)} บาท)` : `รับนำส่งค่าลงทะเบียน (คนละ ${bahtI(cfg.fee)} บาท)`} — ${gLabel(init.kind === 'village' ? String(init.moo) : init.moo)}`} onClose={onClose} footer={<button className="btn btn-primary w-full" disabled={busy} onClick={save}>{busy && <Loader2 className="h-4 w-4 animate-spin" />} บันทึกรับเงิน</button>}>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm font-semibold">จำนวนเงิน (บาท)<input className="input mt-1" inputMode="decimal" value={f.amount} onChange={set('amount')} /></label>
        <div className="text-sm font-semibold">วันที่รับเงิน<ThaiDateInput value={f.date} onChange={(v) => setF({ ...f, date: v })} className="mt-1" /></div>
        <label className="text-sm font-semibold">เลขที่ใบรับเงิน/อ้างอิง<input className="input mt-1" value={f.receiptNo} onChange={set('receiptNo')} /></label>
        <label className="text-sm font-semibold">ผู้นำส่ง (ชื่อ อสม./ตัวแทน)<input className="input mt-1" value={f.payer} onChange={set('payer')} /></label>
        <label className="text-sm font-semibold">ผู้รับเงิน (เจ้าหน้าที่)<input className="input mt-1" value={f.receiver} onChange={set('receiver')} /></label>
        <label className="text-sm font-semibold">หมายเหตุ<input className="input mt-1" value={f.note} onChange={set('note')} /></label>
      </div>
    </Modal>
  );
}

// ---------- เช็คชื่อขึ้นรถ ----------
function BusTab({ cfg, list, writable, say }) {
  const buses = cfg.buses?.length ? cfg.buses : [{ no: 1, name: 'รถคันที่ 1', seats: 40 }];
  const [view, setView] = useState('all');
  const upd = async (t, patch) => { try { await updateDoc(doc(db, 'tripTravelers', t.id), patch); } catch (e) { say({ type: 'error', text: e.message }); } };
  const autoAssign = async () => {
    if (!window.confirm('จัดคนขึ้นรถอัตโนมัติ (เรียงตามกลุ่ม/หมู่บ้าน) ตามจำนวนที่นั่ง? ค่าที่จัดไว้เดิมจะถูกแทนที่')) return;
    try { const b = writeBatch(db); let bi = 0, used = 0; list.forEach((t) => { while (bi < buses.length - 1 && used >= (Number(buses[bi].seats) || 40)) { bi += 1; used = 0; } b.update(doc(db, 'tripTravelers', t.id), { bus: String(buses[bi].no) }); used += 1; }); await b.commit(); say({ text: 'จัดรถเรียบร้อย' }); } catch (e) { say({ type: 'error', text: e.message }); }
  };
  const shown = list.filter((t) => view === 'all' || (view === 'none' ? !t.bus : String(t.bus) === view));
  const boarded = list.filter((t) => t.boarded).length;
  return (
    <div className="space-y-3">
      <div className="card flex flex-wrap items-center gap-2 p-3">
        <select className="input !w-auto" value={view} onChange={(e) => setView(e.target.value)}><option value="all">ทุกคัน ({list.length})</option><option value="none">ยังไม่จัดรถ ({list.filter((t) => !t.bus).length})</option>{buses.map((b) => <option key={b.no} value={String(b.no)}>{b.name} ({list.filter((t) => String(t.bus) === String(b.no)).length}/{b.seats || '-'})</option>)}</select>
        <Badge className="bg-rose-100 text-rose-700">ขึ้นรถแล้ว {boarded}/{list.length}</Badge>
        {writable && <button className="btn btn-outline ml-auto" onClick={autoAssign}>จัดรถอัตโนมัติ</button>}
      </div>
      {!shown.length ? <EmptyState title="ไม่มีรายชื่อ" /> : (
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((t) => (
            <div key={t.id} className={`flex items-center gap-3 rounded-xl border p-3 ${t.boarded ? 'border-emerald-300 bg-emerald-50' : 'border-slate-200 bg-white'}`}>
              <input type="checkbox" className="h-7 w-7" checked={!!t.boarded} disabled={!writable} onChange={(e) => upd(t, { boarded: e.target.checked })} aria-label="ขึ้นรถแล้ว" />
              <div className="min-w-0 flex-1"><div className="truncate font-bold">{t.name}</div><div className="truncate text-xs text-slate-500">{gLabel(gKey(t))} · {t.phone || 'ไม่มีเบอร์'}</div></div>
              <select className="input !w-24 !py-1 text-sm" value={t.bus || ''} disabled={!writable} onChange={(e) => upd(t, { bus: e.target.value })}><option value="">ไม่ระบุ</option>{buses.map((b) => <option key={b.no} value={String(b.no)}>คัน {b.no}</option>)}</select>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ---------- รายงาน (Excel + PDF) ----------
function Reports({ cfg, list, payments, sum }) {
  const byG = (rowFn) => { const out = []; let last = null; list.forEach((t) => { const k = gKey(t); if (k !== last) { out.push({ __group: gLabel(k) }); last = k; } out.push(rowFn(t)); }); return out; };
  const numbered = (rows) => { let n = 0; return rows.map((r) => (r.__group ? r : [++n, ...r])); };
  const plain = (rows) => rows.filter((r) => !r.__group);
  const buses = cfg.buses?.length ? cfg.buses : [{ no: 1, name: 'รถคันที่ 1', seats: 40 }];
  const R = {
    list: { name: 'รายชื่อผู้เดินทาง', head: ['ที่', 'ชื่อ - สกุล', 'ประเภท', 'หมู่ที่', 'เบอร์โทร', 'จ่ายค่าลงทะเบียน', 'หมายเหตุ'], widths: [5, 25, 16, 7, 15, 16, 16], al: ['c', '', '', 'c', '', 'c', ''], rows: () => byG((t) => [t.name, tLabel(t), t.moo || '-', t.phone || '', t.paid ? `จ่ายแล้ว ${bahtI(cfg.fee)}` : '', t.substituteFor ? `แทน ${t.substituteFor}` : '']) },
    insure: { name: 'รายชื่อผู้เดินทางเพื่อทำประกันภัยการเดินทาง', head: ['ที่', 'ชื่อ - สกุล', 'เลขบัตรประชาชน', 'วันเกิด', 'อายุ', 'เบอร์โทร', 'ผู้รับผลประโยชน์', 'เบอร์ผู้รับ'], widths: [5, 24, 17, 12, 6, 13, 14, 9], al: ['c', '', 'c', 'c', 'c', '', '', ''], rows: () => byG((t) => [t.name, t.idCard || '', t.birthday ? fmtDate(t.birthday) : '', ageOf(t.birthday), t.phone || '', t.beneficiary || '', t.beneficiaryPhone || '']) },
  };
  const subsList = list.filter((t) => t.ttype === 'ตัวแทน อสม.');
  const subRows = () => subsList.map((t, i) => [i + 1, t.name, t.moo ? `หมู่ ${t.moo} ${villageName(t.moo)}` : '-', t.substituteFor || '(ยังไม่ระบุ)', t.phone || '']);
  const SUBH = ['ที่', 'ชื่อผู้เดินทางแทน', 'หมู่บ้าน', 'เดินทางแทน อสม.', 'เบอร์โทร'];
  const printSubs = () => openTripPrint({ cfg, sections: [{ title: 'รายชื่อตัวแทน อสม. (เดินทางแทน)', sub: `จำนวน ${subsList.length} คน`, head: SUBH, widths: [6, 28, 22, 28, 16], align: ['c', '', '', '', ''], rows: subRows() }] });
  const expSubs = () => exportXlsx(subRows().map((r) => Object.fromEntries(SUBH.map((h, i) => [h, r[i]]))), 'ตัวแทน อสม.', 'รายชื่อตัวแทน อสม.เดินทางแทน');
  const typeRows = () => [...new Set([...TTYPES, 'เจ้าหน้าที่ รพ.สต.'])].map((ty) => [ty, list.filter((t) => tLabel(t) === ty).length]).filter((r) => r[1]).map((r, i) => [i + 1, ...r]);
  const TYH = ['ที่', 'ประเภทการเดินทาง', 'จำนวน (คน)'];
  const printTypes = () => openTripPrint({ cfg, sections: [{ title: 'สรุปจำนวนผู้เดินทางแยกตามประเภท', sub: `รวม ${list.length} คน`, head: TYH, widths: [8, 62, 30], align: ['c', '', 'c'], rows: [...typeRows(), ['', 'รวม', list.length]] }] });
  const expTypes = () => exportXlsx(typeRows().map((r) => Object.fromEntries(TYH.map((h, i) => [h, r[i]]))), 'สรุปประเภท', 'สรุปผู้เดินทางแยกประเภท');
  const exp = (k) => { const r = R[k]; exportXlsx(plain(numbered(r.rows())).map((row) => Object.fromEntries(r.head.map((h, i) => [h, row[i]]))), r.name, `${r.name}`); };
  const printOne = (k, land = false) => { const r = R[k]; openTripPrint({ cfg, land, sections: [{ title: r.name, sub: `จำนวน ${list.length} คน`, head: r.head, widths: r.widths, align: r.al, rows: numbered(r.rows()) }] }); };
  const boardSections = () => buses.map((b) => { const ts = list.filter((t) => String(t.bus) === String(b.no)); let n = 0; return { title: `เช็คชื่อขึ้นรถ — ${b.name}`, sub: `จำนวน ${ts.length} คน`, head: ['ที่', 'ชื่อ - สกุล', 'กลุ่ม/หมู่บ้าน', 'เบอร์โทร', 'ขาไป', 'ขากลับ', 'หมายเหตุ'], widths: [5, 26, 19, 14, 9, 9, 18], align: ['c', '', '', '', 'c', 'c', ''], rows: ts.map((t) => [++n, t.name, gLabel(gKey(t)).replace('อสม. ', ''), t.phone || '', '☐', '☐', '']) }; }).concat(list.some((t) => !t.bus) ? [{ title: 'เช็คชื่อขึ้นรถ — ยังไม่จัดรถ', head: ['ที่', 'ชื่อ - สกุล', 'กลุ่ม/หมู่บ้าน', 'เบอร์โทร', 'ขาไป', 'ขากลับ', 'หมายเหตุ'], widths: [5, 26, 19, 14, 9, 9, 18], align: ['c', '', '', '', 'c', 'c', ''], rows: list.filter((t) => !t.bus).map((t, i) => [i + 1, t.name, gLabel(gKey(t)), t.phone || '', '☐', '☐', '']) }] : []);
  const expBoard = () => exportXlsx(list.map((t, i) => ({ 'ที่': i + 1, 'ชื่อ - สกุล': t.name, 'กลุ่ม/หมู่บ้าน': gLabel(gKey(t)), 'เบอร์โทร': t.phone || '', 'รถคันที่': t.bus || '', 'ขึ้นรถ': t.boarded ? '✓' : '' })), 'เช็คชื่อขึ้นรถ', 'เช็คชื่อขึ้นรถ');
  const finRows = () => sum.rows.filter((g) => g.count || g.remitted || g.fundReceived).map((g, i) => [i + 1, g.label, g.count, bahtI(g.expectedFee), bahtI(g.collected), bahtI(g.remitted), bahtI(g.toRemit), isNoFund(g.key) ? '-' : bahtI(g.fundReceived), isNoFund(g.key) ? '-' : g.fundLeft > 0 ? bahtI(g.fundLeft) : 'ครบ']);
  const payRows = () => [...payments].sort((a, b) => String(a.date).localeCompare(String(b.date))).map((p, i) => [i + 1, fmtDate(p.date), p.kind === 'village' ? 'เงินหมู่บ้าน' : 'ค่าลงทะเบียน', gLabel(p.kind === 'village' ? String(p.moo || '?') : p.moo || 'staff'), fmtBaht(p.amount), p.receiptNo || '', p.payer || '', p.receiver || '']);
  const printFin = () => openTripPrint({ cfg, land: true, sign: true, sections: [
    { title: 'รายงานสรุปการเก็บเงิน/นำส่งเงิน แยกตามกลุ่ม', head: ['ที่', 'กลุ่ม/หมู่บ้าน', 'ผู้เดินทาง', 'ควรเก็บ', 'เก็บแล้ว', 'นำส่งแล้ว', 'รอนำส่ง', 'เงินหมู่บ้านส่งแล้ว', 'ค้างส่ง'], widths: [5, 25, 9, 10, 10, 10, 10, 11, 10], align: ['c', '', 'c', 'r', 'r', 'r', 'r', 'r', 'r'], rows: [...finRows(), ['', 'รวม', sum.total.count, bahtI(sum.total.expectedFee), bahtI(sum.total.collected), bahtI(sum.total.remitted), bahtI(sum.total.toRemit), bahtI(sum.total.fundReceived), bahtI(Math.max(0, sum.total.fundLeft))]] },
    { title: 'รายงานรายการรับนำส่งเงิน', head: ['ที่', 'วันที่', 'ประเภท', 'กลุ่ม/หมู่บ้าน', 'จำนวนเงิน', 'เลขที่ใบรับเงิน', 'ผู้นำส่ง', 'ผู้รับเงิน'], widths: [5, 12, 13, 25, 12, 12, 11, 10], align: ['c', 'c', '', '', 'r', '', '', ''], rows: payRows() }] });
  const expFin = () => exportXlsx(finRows().map((r) => Object.fromEntries(['ที่', 'กลุ่ม/หมู่บ้าน', 'ผู้เดินทาง', 'ควรเก็บ', 'เก็บแล้ว', 'นำส่งแล้ว', 'รอนำส่ง', 'เงินหมู่บ้านส่งแล้ว', 'ค้างส่ง'].map((h, i) => [h, r[i]]))), 'สรุปการเงิน', 'สรุปการเก็บเงินเที่ยวปันสุข');
  const expPay = () => exportXlsx(payRows().map((r) => Object.fromEntries(['ที่', 'วันที่', 'ประเภท', 'กลุ่ม/หมู่บ้าน', 'จำนวนเงิน', 'เลขที่ใบรับเงิน', 'ผู้นำส่ง', 'ผู้รับเงิน'].map((h, i) => [h, r[i]]))), 'รายการรับเงิน', 'รายการรับนำส่งเงินเที่ยวปันสุข');
  const Row = ({ t, d, x, p }) => (<div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-3"><div className="min-w-0 flex-1"><div className="font-bold">{t}</div><div className="text-xs text-slate-500">{d}</div></div>{x && <button className="btn btn-outline !py-1.5 text-sm" onClick={x}><FileSpreadsheet className="h-4 w-4" /> Excel</button>}<button className="btn btn-primary !py-1.5 text-sm" onClick={p}><Printer className="h-4 w-4" /> PDF / พิมพ์</button></div>);
  return (
    <div className="space-y-2">
      <Row t="1. รายชื่อผู้เดินทาง" d="แยกเจ้าหน้าที่ รพ.สต. และ อสม. รายหมู่บ้าน พร้อมเบอร์โทรและสถานะจ่ายค่าลงทะเบียน" x={() => exp('list')} p={() => printOne('list')} />
      <Row t="1.1 รายชื่อตัวแทน อสม. (เดินทางแทนใคร)" d={`ตัวแทน ${subsList.length} คน — ระบุชื่อ อสม. ที่เดินทางแทน`} x={expSubs} p={printSubs} />
      <Row t="1.2 สรุปจำนวนผู้เดินทางแยกตามประเภท" d="โควต้า / ตัวแทน อสม. / ผู้ใหญ่บ้าน / นายกเทศมนตรี / เจ้าหน้าที่เทศบาล / ผู้ติดตาม ฯลฯ" x={expTypes} p={printTypes} />
      <Row t="2. รายงานส่งรายชื่อทำประกันภัยการเดินทาง" d="ชื่อ เลขบัตร วันเกิด อายุ เบอร์โทร ผู้รับผลประโยชน์ — ส่งบริษัทประกันภัย" x={() => exp('insure')} p={() => printOne('insure', true)} />
      <Row t="3. ใบเช็คชื่อขึ้นรถ" d="แยกรายคัน มีช่องติ๊กขาไป/ขากลับ (จัดรถที่แท็บ “เช็คชื่อขึ้นรถ”)" x={expBoard} p={() => openTripPrint({ cfg, sections: boardSections() })} />
      <Row t="4. รายงานการเก็บเงิน/นำส่งเงิน (สรุปแยกกลุ่ม + รายการรับเงิน)" d="ค่าลงทะเบียนคนละ 200 บาท และเงินหมู่บ้านละ 2,000 บาท — Excel ได้ 2 ไฟล์" x={expFin} p={printFin} />
      <div className="flex justify-end"><button className="btn btn-outline !py-1.5 text-sm" onClick={expPay}><FileSpreadsheet className="h-4 w-4" /> Excel รายการรับเงินแต่ละครั้ง</button></div>
    </div>
  );
}

// ---------- ตั้งค่าทริป ----------
function SetTab({ cfg, writable, say }) {
  const [f, setF] = useState({ ...cfg, buses: cfg.buses?.length ? cfg.buses : TRIP_DEFAULT.buses }); const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const setBus = (i, k, v) => setF({ ...f, buses: f.buses.map((b, j) => (j === i ? { ...b, [k]: v } : b)) });
  const save = async () => {
    setBusy(true);
    try { await setDoc(doc(db, 'tripConfig', 'main'), { title: clean(f.title), destination: clean(f.destination), dateStart: f.dateStart || '', dateEnd: f.dateEnd || '', fee: Number(f.fee) || 0, villageFund: Number(f.villageFund) || 0, insurer: clean(f.insurer), buses: f.buses.map((b, i) => ({ no: i + 1, name: clean(b.name) || `รถคันที่ ${i + 1}`, seats: Number(b.seats) || 0 })), updatedAt: serverTimestamp() }); say({ text: 'บันทึกการตั้งค่าแล้ว' }); } catch (e) { say({ type: 'error', text: e.message }); }
    setBusy(false);
  };
  return (
    <div className="card max-w-3xl space-y-3 p-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm font-semibold sm:col-span-2">ชื่อทริป<input className="input mt-1" value={f.title} onChange={set('title')} disabled={!writable} /></label>
        <label className="text-sm font-semibold">สถานที่/จุดหมาย<input className="input mt-1" value={f.destination} onChange={set('destination')} disabled={!writable} /></label>
        <label className="text-sm font-semibold">บริษัทประกันภัย (ถ้ามี)<input className="input mt-1" value={f.insurer} onChange={set('insurer')} disabled={!writable} /></label>
        <div className="text-sm font-semibold">วันที่ไป<ThaiDateInput value={f.dateStart} onChange={(v) => setF({ ...f, dateStart: v })} className="mt-1" /></div>
        <div className="text-sm font-semibold">วันที่กลับ<ThaiDateInput value={f.dateEnd} onChange={(v) => setF({ ...f, dateEnd: v })} className="mt-1" /></div>
        <label className="text-sm font-semibold">ค่าลงทะเบียนต่อคน (บาท)<input className="input mt-1" inputMode="numeric" value={f.fee} onChange={set('fee')} disabled={!writable} /></label>
        <label className="text-sm font-semibold">เงินหมู่บ้านต่อหมู่ (บาท)<input className="input mt-1" inputMode="numeric" value={f.villageFund} onChange={set('villageFund')} disabled={!writable} /></label>
      </div>
      <div>
        <div className="mb-1 text-sm font-bold">รถโดยสาร</div>
        {f.buses.map((b, i) => (<div key={i} className="mb-2 flex items-center gap-2"><span className="w-14 text-sm text-slate-500">คันที่ {i + 1}</span><input className="input flex-1" placeholder="ชื่อ/ทะเบียนรถ" value={b.name} onChange={(e) => setBus(i, 'name', e.target.value)} disabled={!writable} /><input className="input !w-24" inputMode="numeric" placeholder="ที่นั่ง" value={b.seats} onChange={(e) => setBus(i, 'seats', e.target.value)} disabled={!writable} />{writable && f.buses.length > 1 && <button className="text-red-500" onClick={() => setF({ ...f, buses: f.buses.filter((_, j) => j !== i) })}><Trash2 className="h-4 w-4" /></button>}</div>))}
        {writable && <button className="btn btn-outline !py-1 text-sm" onClick={() => setF({ ...f, buses: [...f.buses, { no: f.buses.length + 1, name: `รถคันที่ ${f.buses.length + 1}`, seats: 40 }] })}><Plus className="h-4 w-4" /> เพิ่มรถ</button>}
      </div>
      {writable && <button className="btn btn-primary" onClick={save} disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />} บันทึกการตั้งค่า</button>}
    </div>
  );
}
