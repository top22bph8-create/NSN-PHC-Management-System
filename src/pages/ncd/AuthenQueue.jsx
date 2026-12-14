// คิวขอเปิดสิทธิ์การรับบริการ (Authen) ผ่าน QM smart — เลือกคนที่จะเปิดสิทธิ์ (ติ๊กรายคน/ทั้งหมด) กำหนดจำนวนสูงสุดต่อครั้ง
// กดแล้วเครื่อง JHCIS (run-watch) เปิดสิทธิ์ทีละราย ตัวเลขบนหน้านี้นับสด สำเร็จแล้วย้ายไปช่อง "เปิดสิทธิ์สำเร็จ รอนำเข้า JHCIS"
// ระบบนี้ไม่เก็บรหัสผ่าน QM — เจ้าหน้าที่ล็อกอิน QM smart บนเครื่อง JHCIS เอง
import { useEffect, useMemo, useState } from 'react';
import { deleteField, doc, onSnapshot, serverTimestamp, setDoc, updateDoc, writeBatch } from 'firebase/firestore';
import { BadgeCheck, CheckCircle2, Copy, Loader2, Play, XCircle } from 'lucide-react';
import { db } from '../../firebase';
import { useAuth } from '../../context/AuthContext';
import { writeAudit } from '../../lib/audit';
import { fmtDate } from '../../lib/thai';
import { Modal } from '../../components/ui';
import { JhcisLinkStatus, QmLoginButton } from '../../components/SyncNowButton';

const fmtCid = (c) => String(c || '').replace(/^(\d)(\d{4})(\d{5})(\d{2})(\d)$/, '$1-$2-$3-$4-$5');
const toD = (t) => (t?.toDate ? t.toDate() : t?.seconds ? new Date(t.seconds * 1000) : null);
const tm = (t) => { const d = toD(t); return d ? d.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }) + ' น.' : ''; };
const ms = (t) => toD(t)?.getTime() || 0;
const MAXKEY = 'nsn.authenMax';
const validCid = (r) => /^\d{13}$/.test(String(r.cid || '').replace(/\D/g, ''));
const byVillage = (a, b) => (Number(a.villageNo) || 999) - (Number(b.villageNo) || 999) || String(a.name || '').localeCompare(String(b.name || ''), 'th');
const mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;


// Claim Code ของรายที่เปิดสิทธิ์แล้ว: แสดงเลข (ดึงจาก QM อัตโนมัติ) หรือกรอกเองถ้า QM ไม่มี — เครื่อง JHCIS จะเติมลงวิสิตให้ (ทั้งตอนนำเข้า และรายที่นำเข้าไปแล้วด้วย claim-backfill)
function ClaimBox({ r, who, onMsg }) {
  const a = r.authen || {}; const [v, setV] = useState(''); const [busy, setBusy] = useState(false); const [edit, setEdit] = useState(false);
  const code = v.trim().toUpperCase(); const okCode = /^[A-Z0-9]{6,20}$/.test(code);
  const save = async () => {
    if (!okCode) return onMsg('Claim Code ต้องเป็นตัวอักษรอังกฤษ/ตัวเลข 6–20 ตัว เช่น EP2641531317');
    setBusy(true);
    try {
      await updateDoc(doc(db, 'ncdScreenings', r.id), { 'authen.claimCode': code, 'authen.claimRight': 'กรอกเอง', 'authen.claimAt': serverTimestamp(), 'authen.claimManual': true, 'authen.claimBy': who, 'authen.claimWritten': deleteField() });
      writeAudit({ action: 'update', module: 'ncd-screening', docId: r.id, label: `กรอก Claim Code เอง ${r.name}` }).catch(() => {});
      onMsg(r.jhcis === 'done' ? `บันทึก Claim Code ของ ${r.name} แล้ว — รายนี้นำเข้า JHCIS ไปแล้ว ให้ดับเบิลคลิก claim-backfill.bat เพื่อเติมเลขลงวิสิต` : `บันทึก Claim Code ของ ${r.name} แล้ว — จะถูกใส่ลง JHCIS ตอนนำเข้า`);
      setV(''); setEdit(false);
    } catch (e) { onMsg(e.message || 'บันทึกไม่สำเร็จ'); } finally { setBusy(false); }
  };
  if (a.claimCode && !edit) return (
    <span className="inline-flex flex-wrap items-center gap-1.5 text-xs"><span className="rounded bg-violet-50 px-2 py-0.5 font-mono font-semibold text-violet-800">Claim Code {a.claimCode}</span>
      {r.jhcis === 'done' && (a.claimWritten ? <span className="rounded bg-emerald-50 px-2 py-0.5 text-emerald-800">เติมลง JHCIS แล้ว</span> : <span className="rounded bg-amber-50 px-2 py-0.5 text-amber-800">รอเติมลง JHCIS (claim-backfill.bat)</span>)}
      <button type="button" className="text-slate-400 underline" onClick={() => setEdit(true)}>แก้</button></span>);
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5 text-xs"><span className="text-amber-700">ยังไม่มี Claim Code</span>
      <input className="input !w-44 !py-1 font-mono text-xs uppercase" placeholder="กรอก เช่น EP2641531317" value={v} maxLength={20} onChange={(e) => setV(e.target.value.replace(/[^A-Za-z0-9]/g, ''))} onKeyDown={(e) => { if (e.key === 'Enter') save(); }} />
      <button type="button" disabled={busy || !code} className="rounded-lg bg-white px-2 py-1 font-semibold text-violet-700 ring-1 ring-violet-200 hover:bg-violet-50 disabled:opacity-50" onClick={save}>{busy ? '…' : 'บันทึก'}</button>
      {edit && <button type="button" className="text-slate-400 underline" onClick={() => setEdit(false)}>ยกเลิก</button>}</span>);
}

export default function AuthenQueue({ rows, onClose, onImport }) {
  const { profile } = useAuth();
  const [tab, setTab] = useState('requested'); const [msg, setMsg] = useState(''); const [busy, setBusy] = useState('');
  const [sel, setSel] = useState(() => new Set()); const [q, setQ] = useState('');
  const [max, setMax] = useState(() => { try { return Math.max(1, Math.min(100, Number(localStorage.getItem(MAXKEY)) || 20)); } catch { return 20; } });
  const [req, setReq] = useState(null); const [watch, setWatch] = useState(null); const [now, setNow] = useState(Date.now());
  useEffect(() => onSnapshot(doc(db, 'syncRequests', 'authenqm'), (s) => setReq(s.exists() ? s.data() : null), () => setReq(null)), []);
  useEffect(() => onSnapshot(doc(db, 'settings', 'syncWatcher'), (s) => setWatch(s.exists() ? s.data() : null), () => setWatch(null)), []);
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const who = profile?.name || profile?.email || '';
  const all = useMemo(() => (rows || []).filter((r) => r.authen?.status), [rows]);
  const waiting = useMemo(() => all.filter((r) => r.authen.status === 'requested').sort(byVillage), [all]);
  const ready = useMemo(() => all.filter((r) => r.authen.status === 'opened' && r.jhcis !== 'done').sort((a, b) => ms(b.authen.doneAt) - ms(a.authen.doneAt)), [all]);
  const imported = useMemo(() => all.filter((r) => r.authen.status === 'opened' && r.jhcis === 'done').sort((a, b) => ms(b.jhcisAt) - ms(a.jhcisAt)), [all]);
  const cancelled = useMemo(() => all.filter((r) => r.authen.status === 'cancelled'), [all]);
  const text = q.trim().toLowerCase();
  const match = (r) => !text || String(r.name || '').toLowerCase().includes(text) || String(r.cid || '').includes(text.replace(/\D/g, '') || '§') || String(r.villageNo || '') === text;
  const shown = useMemo(() => ({ requested: waiting.filter(match), ready: ready.filter(match), imported: imported.filter(match), cancelled: cancelled.filter(match) })[tab] || [], [tab, waiting, ready, imported, cancelled, text]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- ความคืบหน้าของรอบที่กำลังทำ ----
  const runId = String(req?.runId || '');
  const run = useMemo(() => (runId ? all.filter((r) => String(r.authen.pickRun || '') === runId) : []), [all, runId]);
  const okN = run.filter((r) => r.authen.status === 'opened').length;
  const badN = run.filter((r) => r.authen.status === 'requested' && r.authen.qmError).length;
  const total = Number(req?.total) || run.length;
  const reqAt = ms(req?.requestedAt);
  const active = !!req && (req.status === 'pending' || req.status === 'running') && now - reqAt < 2 * 3600 * 1000 && !!runId;
  const online = !!ms(watch?.lastSeenAt) && now - ms(watch.lastSeenAt) < 90 * 1000;
  const elapsed = reqAt ? Math.max(0, Math.round((now - reqAt) / 1000)) : 0;
  const finishedToday = !!req && !active && !!runId && toD(req.finishedAt || req.requestedAt)?.toDateString() === new Date().toDateString();

  const selValid = waiting.filter((r) => sel.has(r.id) && validCid(r));
  const willDo = Math.min(selValid.length, max);
  const toggle = (id) => setSel((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const selectable = shown.filter(validCid);
  const allShownSel = tab === 'requested' && selectable.length > 0 && selectable.every((r) => sel.has(r.id));
  const setMaxSave = (v) => { const n = Math.max(1, Math.min(100, Number(v) || 1)); setMax(n); try { localStorage.setItem(MAXKEY, String(n)); } catch { /* ไม่เป็นไร */ } };
  const copy = async (t, label) => { try { await navigator.clipboard.writeText(String(t)); setMsg(`คัดลอก${label}แล้ว`); } catch { setMsg('คัดลอกไม่ได้ — เลือกข้อความแล้วคัดลอกเอง'); } };

  const start = async () => {
    const picked = waiting.filter((r) => sel.has(r.id) && validCid(r)).slice(0, max); if (!picked.length) return;
    setBusy('run'); setMsg('');
    try {
      const rid = String(Date.now()); const ids = new Set(picked.map((r) => r.id));
      const upd = waiting.filter((r) => ids.has(r.id) || r.authen.pickRun);
      for (let i = 0; i < upd.length; i += 400) {
        const b = writeBatch(db);
        upd.slice(i, i + 400).forEach((r) => b.update(doc(db, 'ncdScreenings', r.id), ids.has(r.id) ? { 'authen.pickRun': rid, 'authen.qmError': deleteField() } : { 'authen.pickRun': deleteField() }));
        await b.commit();
      }
      await setDoc(doc(db, 'syncRequests', 'authenqm'), { status: 'pending', requestedAt: serverTimestamp(), requestedBy: profile?.email || '', message: '', kind: 'authenqm', runId: rid, total: picked.length });
      setSel(new Set()); setMsg(`ส่งคำสั่งเปิดสิทธิ์ ${picked.length} ราย แล้ว — รอเครื่อง JHCIS เริ่มทำงาน`);
    } catch (e) { setMsg('ส่งคำสั่งไม่สำเร็จ: ' + (e.code || e.message)); } finally { setBusy(''); }
  };
  const mark = async (r, status) => {
    setBusy(r.id);
    try {
      await updateDoc(doc(db, 'ncdScreenings', r.id), { 'authen.status': status, 'authen.doneBy': who, 'authen.doneAt': serverTimestamp() });
      await writeAudit({ action: 'update', module: 'ncd-screening', docId: r.id, label: `Authen ${status === 'opened' ? 'เปิดสิทธิ์แล้ว (เอง)' : 'ยกเลิก'}: ${r.name}` });
    } catch (e) { setMsg(e.message || 'บันทึกไม่สำเร็จ'); } finally { setBusy(''); }
  };
  const TABS = [['requested', 'รอเปิดสิทธิ์', waiting.length, 'amber'], ['ready', 'เปิดสิทธิ์สำเร็จ รอนำเข้า JHCIS', ready.length, 'emerald'], ['imported', 'นำเข้า JHCIS แล้ว', imported.length, 'sky'], ['cancelled', 'ยกเลิก', cancelled.length, 'slate']];
  const tone = { amber: 'bg-amber-500', emerald: 'bg-emerald-500', sky: 'bg-sky-500', slate: 'bg-slate-500' };

  return (
    <Modal title="เปิดสิทธิ์ Authen ผ่าน QM smart" wide onClose={onClose} footer={<button className="btn btn-outline" onClick={onClose}>ปิด</button>}>
      <div className="space-y-3 text-sm">
        {/* แถบสถานะขณะดำเนินการ */}
        {active && (
          <div className="overflow-hidden rounded-2xl border border-sky-200 bg-gradient-to-r from-sky-50 via-white to-indigo-50 p-3 shadow-sm" role="status" aria-live="polite">
            <div className="flex flex-wrap items-center gap-3">
              <Loader2 className="h-6 w-6 animate-spin text-sky-600" />
              <div className="min-w-0 flex-1">
                <div className="font-bold text-sky-900">{req.status === 'running' ? 'กำลังดำเนินการเปิดสิทธิ์ผ่าน QM…' : 'รอเครื่อง JHCIS รับคำสั่ง…'}</div>
                <div className="text-xs text-slate-600">{req.status === 'running' ? 'เบราว์เซอร์ QM จะเปิดที่เครื่อง JHCIS ห้ามปิดหน้าต่างจนกว่าจะเสร็จ' : online ? 'เครื่อง JHCIS เชื่อมต่ออยู่ กำลังเริ่มงาน' : 'ยังไม่พบสัญญาณจากเครื่อง JHCIS — ตรวจว่า run-watch เปิดอยู่'} · ผ่านไป {mmss(elapsed)} นาที</div>
              </div>
              <div className="text-right"><div className="text-3xl font-black tabular-nums text-sky-700 transition-all"><span key={okN} className="inline-block animate-pulse">{okN}</span><span className="text-xl text-slate-400"> / {total}</span></div><div className="text-xs font-semibold text-slate-500">ดำเนินการสำเร็จแล้ว (ราย)</div></div>
            </div>
            <div className="mt-2 h-3 overflow-hidden rounded-full bg-white ring-1 ring-sky-200"><div className="h-full rounded-full bg-gradient-to-r from-sky-400 to-emerald-400 transition-all duration-500" style={{ width: `${total ? Math.min(100, ((okN + badN) / total) * 100) : 0}%` }} /></div>
            {badN > 0 && <div className="mt-1 text-xs font-semibold text-amber-700">ไม่สำเร็จ/ข้าม {badN} ราย (ดูเหตุผลในรายการรอเปิดสิทธิ์)</div>}
          </div>
        )}
        {/* แถบผลหลังทำเสร็จ */}
        {!active && finishedToday && run.length > 0 && (okN > 0 || badN > 0) && (
          <div className="space-y-2">
            {okN > 0 && <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-emerald-300 bg-emerald-50 p-3"><CheckCircle2 className="h-7 w-7 text-emerald-600" /><div className="min-w-0 flex-1"><div className="font-bold text-emerald-900">Authen สำเร็จ {okN} ราย — รอนำเข้า JHCIS</div><div className="text-xs text-emerald-800">รายชื่ออยู่ในช่อง “เปิดสิทธิ์สำเร็จ รอนำเข้า JHCIS” แล้ว</div></div><button type="button" className="btn btn-outline !py-1 text-xs" onClick={() => setTab('ready')}>ดูรายชื่อ</button>{onImport && <button type="button" className="btn btn-primary !py-1 text-xs" onClick={onImport}>ไปนำเข้า JHCIS</button>}</div>}
            {badN > 0 && <div className="rounded-2xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900"><b>ยังไม่ได้เปิดสิทธิ์ {badN} ราย</b> — ติ๊กเลือกในช่อง “รอเปิดสิทธิ์” แล้วกดเปิดสิทธิ์ต่อได้ (หรือเปิดเองที่ QM แล้วกด “เปิดสิทธิ์เองแล้ว”)</div>}
          </div>
        )}
        {req?.status === 'failed' && !active && <div className="rounded-xl bg-red-50 p-2 text-xs text-red-700">❌ ครั้งล่าสุดไม่สำเร็จ: {req.message || 'ดูไฟล์ sync.log บนเครื่อง JHCIS'} — ถ้าเป็นเรื่องหลุดจากระบบ QM ให้กดปุ่ม “ล็อกอิน QM smart” ในหน้าหลักแล้วทำใหม่</div>}

        <div role="tablist" className="flex flex-wrap gap-2">
          {TABS.map(([k, t, n, c]) => <button key={k} role="tab" aria-selected={tab === k} type="button" onClick={() => setTab(k)} className={`inline-flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-bold ring-1 transition ${tab === k ? 'bg-white text-slate-900 shadow ring-slate-300' : 'bg-slate-50 text-slate-600 ring-transparent hover:bg-white'}`}><span className={`grid min-w-6 place-items-center rounded-full px-1.5 py-0.5 text-[11px] text-white ${tone[c]}`}>{n}</span>{t}</button>)}
          <span className="ml-auto self-center"><JhcisLinkStatus watch={watch} now={now} /></span>
        </div>

        {tab === 'requested' && (
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
            <div className="mb-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {[
                ['1', 'ล็อกอิน QM smart', 'กดแล้วล็อกอินเอง จากนั้น “ปิดหน้าต่าง Chrome นั้น” ก่อนไปข้อ 3', <QmLoginButton key="b1" className="!w-full !justify-center !py-1.5 text-xs" />],
                ['2', 'เลือกคนที่จะเปิดสิทธิ์', `ติ๊กเองด้านล่าง หรือกดปุ่มนี้ (ตอนนี้เลือก ${willDo || 0} คน)`, <button key="b2" type="button" disabled={!selectable.length} onClick={() => setSel(new Set(selectable.slice(0, max).map((r) => r.id)))} className="btn btn-outline !w-full !justify-center !py-1.5 text-xs disabled:opacity-50">เลือก {Math.min(max, selectable.length)} คนแรก</button>],
                ['3', 'เปิดสิทธิ์ที่เลือก', 'ระบบสั่งเครื่อง JHCIS เปิด QM แล้วทำให้ทีละราย ดูแถบความคืบหน้า', <button key="b3" type="button" disabled={active || busy === 'run' || !willDo} onClick={start} className="btn btn-primary !w-full !justify-center !py-1.5 text-xs disabled:opacity-50">▶ เปิดสิทธิ์ที่เลือก</button>],
                ['4', 'นำเข้า JHCIS', 'เมื่อ Authen สำเร็จ ไปนำเข้าข้อมูลคัดกรองเข้า JHCIS', onImport ? <button key="b4" type="button" onClick={onImport} className="btn btn-outline !w-full !justify-center !py-1.5 text-xs">ไปนำเข้า JHCIS{ready.length ? ` (${ready.length})` : ''}</button> : null],
              ].map(([n, t, d, btn]) => (
                <div key={n} className="flex flex-col gap-1.5 rounded-xl bg-white p-2.5 ring-1 ring-slate-200">
                  <div className="flex items-center gap-2"><span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-sky-600 text-sm font-bold text-white">{n}</span><span className="text-sm font-bold text-slate-800">{t}</span></div>
                  <p className="text-[11px] leading-snug text-slate-500">{d}</p>
                  <div className="mt-auto">{btn}</div>
                </div>
              ))}
            </div>
            {/already in use|launchPersistentContext/i.test(String(req?.message || '')) && req?.status === 'failed' && !active && <div className="mb-3 rounded-xl border border-red-300 bg-red-50 p-2 text-xs font-semibold text-red-800">⚠️ หน้าต่าง Chrome ของ QM ยังเปิดค้างอยู่บนเครื่อง JHCIS — ปิดหน้าต่าง Chrome นั้นให้หมดก่อน แล้วกดข้อ 3 ใหม่ (ไม่ต้องล็อกอินใหม่ถ้ายังไม่หลุด)</div>}
            <div className="flex flex-wrap items-end gap-3">
              <label className="text-xs font-semibold text-slate-700">จำนวนสูงสุดต่อครั้ง
                <div className="mt-1 flex items-center gap-1"><input type="number" min="1" max="100" value={max} onChange={(e) => setMaxSave(e.target.value)} className="w-20 rounded-lg border border-slate-300 px-2 py-1.5 text-sm" />{[10, 20, 50, 100].map((n) => <button key={n} type="button" onClick={() => setMaxSave(n)} className={`rounded-lg px-2 py-1.5 text-xs font-bold ring-1 ${max === n ? 'bg-sky-600 text-white ring-sky-600' : 'bg-white text-slate-600 ring-slate-200'}`}>{n}</button>)}</div>
              </label>
              <label className="min-w-40 flex-1 text-xs font-semibold text-slate-700">ค้นหา (ชื่อ / เลขบัตร / เลขหมู่)<input value={q} onChange={(e) => setQ(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-1.5 text-sm" placeholder="พิมพ์เพื่อกรอง" /></label>
              <button type="button" disabled={active || busy === 'run' || !willDo} onClick={start} className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 px-4 py-2.5 text-sm font-bold text-white shadow disabled:opacity-50">{busy === 'run' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />} เปิดสิทธิ์ที่เลือก {willDo ? `(${willDo} ราย)` : ''}</button>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-3 text-xs">
              <label className="inline-flex cursor-pointer items-center gap-2 font-semibold"><input type="checkbox" className="h-4 w-4" checked={allShownSel} onChange={(e) => setSel((s) => { const n = new Set(s); selectable.forEach((r) => (e.target.checked ? n.add(r.id) : n.delete(r.id))); return n; })} /> เลือกทั้งหมดที่แสดง ({selectable.length})</label>
              <button type="button" className="text-sky-700 underline" onClick={() => setSel(new Set(selectable.slice(0, max).map((r) => r.id)))}>เลือก {Math.min(max, selectable.length)} คนแรก</button>
              <button type="button" className="text-sky-700 underline" onClick={() => setSel(new Set())}>ล้างที่เลือก</button>
              <span className="text-slate-600">เลือกแล้ว <b>{selValid.length}</b> คน{selValid.length > max ? <> · <b className="text-amber-700">รอบนี้ทำ {max} คนแรกตามลำดับรายการ</b> (ที่เหลือกดทำต่อได้)</> : null}</span>
            </div>
            <p className="mt-2 text-[11px] text-slate-500">เครื่อง JHCIS จะเปิด QM smart (บัญชีที่เจ้าหน้าที่ล็อกอินไว้) ใส่เลขบัตรทีละราย กด “เปิดสิทธิ์ Authen” ครั้งเดียวต่อราย รายที่ไม่มีเบอร์โทรจะถูกข้ามให้ทำเอง</p>
          </div>
        )}

        {!shown.length && <div className="rounded-xl bg-slate-100 p-4 text-center text-slate-500">ไม่มีรายการ</div>}
        {tab === 'ready' && shown.length > 0 && <div className="flex flex-wrap items-center gap-2 rounded-xl bg-emerald-50 p-2 text-xs text-emerald-900 ring-1 ring-emerald-200"><BadgeCheck className="h-4 w-4" /> เปิดสิทธิ์สำเร็จ {ready.length} ราย รอนำเข้า JHCIS {onImport && <button type="button" className="btn btn-primary !ml-auto !py-1 text-xs" onClick={onImport}>ไปนำเข้า JHCIS</button>}<button type="button" className="btn btn-outline !py-1 text-xs" onClick={() => copy(`เปิดสิทธิ์สำเร็จรอนำเข้า JHCIS (${ready.length} ราย)\n` + ready.map((r, i) => `${i + 1}. ${r.name} ม.${r.villageNo || '-'} ${fmtCid(r.cid)} ${tm(r.authen.doneAt)}`).join('\n'), 'รายชื่อ')}><Copy className="h-3 w-3" /> คัดลอกรายชื่อ</button></div>}
        <ul className="space-y-1.5">
          {shown.slice(0, 300).map((r) => {
            const a = r.authen; const ok = validCid(r); const picked = sel.has(r.id); const inRun = active && String(a.pickRun || '') === runId;
            return (
              <li key={r.id} className={`rounded-xl border p-2.5 ${tab === 'requested' ? (picked ? 'border-emerald-300 bg-emerald-50/60' : 'bg-white') : 'bg-white'} ${inRun ? 'ring-2 ring-sky-300' : ''}`}>
                <div className="flex flex-wrap items-center gap-2">
                  {tab === 'requested' && <input type="checkbox" className="h-5 w-5 shrink-0" checked={picked} disabled={!ok || active} onChange={() => toggle(r.id)} aria-label={`เลือก ${r.name}`} />}
                  <b>{r.name}</b><span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">หมู่ {r.villageNo || '-'}</span>
                  <span className="font-mono text-xs text-slate-500">{fmtCid(r.cid) || 'ไม่มีเลขบัตร'}</span>
                  {inRun && <span className="rounded-full bg-sky-100 px-2 py-0.5 text-xs font-semibold text-sky-800">อยู่ในรอบที่กำลังทำ</span>}
                  {tab === 'requested' && !ok && <span className="rounded bg-red-50 px-2 py-0.5 text-xs text-red-700">ไม่มีเลขบัตร 13 หลัก</span>}
                  {tab === 'requested' && ok && !(a.phone || r.phone) && <span className="rounded bg-amber-50 px-2 py-0.5 text-xs text-amber-800">ไม่มีเบอร์โทร</span>}
                  {a.qmError && a.status === 'requested' && <span className="rounded bg-red-50 px-2 py-0.5 text-xs text-red-700">QM: {a.qmError}</span>}
                  {a.status === 'opened' && <span className="rounded bg-emerald-50 px-2 py-0.5 text-xs text-emerald-800">เปิดสิทธิ์ {a.auto ? 'ผ่าน QM อัตโนมัติ' : `โดย ${a.doneBy || '-'}`} {tm(a.doneAt)}</span>}
                  {r.jhcis === 'done' && <span className="rounded bg-sky-50 px-2 py-0.5 text-xs text-sky-800">นำเข้า JHCIS {tm(r.jhcisAt)}</span>}
                </div>
                <div className="mt-0.5 flex flex-wrap items-center gap-2 pl-0 text-xs text-slate-500">
                  <span>รับบริการ {fmtDate(r.screenDate)} · ขอโดย {a.requestedBy || r.screenedBy || '-'} · โทร {a.phone || r.phone || '-'}</span>
                  {a.status === 'opened' && <ClaimBox r={r} who={who} onMsg={setMsg} />}
                  {tab === 'requested' && <span className="ml-auto inline-flex gap-1.5">
                    <button type="button" disabled={busy === r.id || active} className="rounded-lg bg-white px-2 py-1 font-semibold text-emerald-700 ring-1 ring-emerald-200 hover:bg-emerald-50" onClick={() => mark(r, 'opened')}>เปิดสิทธิ์เองแล้ว</button>
                    <button type="button" disabled={busy === r.id || active} className="rounded-lg bg-white px-2 py-1 font-semibold text-red-600 ring-1 ring-red-200 hover:bg-red-50" onClick={() => mark(r, 'cancelled')}><XCircle className="mr-0.5 inline h-3.5 w-3.5" />ยกเลิก</button>
                    <button type="button" className="rounded-lg bg-white px-2 py-1 font-mono text-slate-600 ring-1 ring-slate-200" onClick={() => copy(r.cid, 'เลขบัตร')}><Copy className="inline h-3 w-3" /></button>
                  </span>}
                </div>
              </li>);
          })}
        </ul>
        {shown.length > 300 && <div className="text-xs text-slate-500">แสดง 300 รายการแรก จาก {shown.length} (ใช้ช่องค้นหาเพื่อกรอง)</div>}
        {msg && <div className="text-xs text-slate-600" role="status">{msg}</div>}
      </div>
    </Modal>
  );
}
