// ตรวจสอบบริการและปิดสิทธิ์รายวัน
// หลักการ สปสช.: ให้บริการ · เปิด Authen · ปิดสิทธิ์ · Claim Code ต้องเป็นวันเดียวกัน
// หน้านี้ "ตรวจสอบ" งานคัดกรองทุกโครงการ (NCD / Hep / สาวไทยแก้มแดง) ที่นำเข้า JHCIS วันนี้ จากข้อมูลจริงในระบบ
// แล้วพาทำขั้นตอนปิดสิทธิ์ต่อ — การปิดสิทธิ์จริงทำในโปรแกรม J2Claim บนเครื่อง JHCIS (ส่งข้อมูลไป สปสช. ย้อนคืนไม่ได้)
// จึงไม่ปิดอัตโนมัติจากหน้าเว็บ ผู้อำนวยการสั่ง/ยืนยันทุกรอบ
// รายการ "พร้อมปิดสิทธิ์" มาจากเครื่อง JHCIS (closeready-push.bat → Cloud Function ingestCloseReady → dailyClose/{วันที่}) ไม่มีชื่อ/เลขบัตร
// ปุ่ม "ปิดสิทธิ์แบบกลุ่ม" คัดลอกคำสั่งพร้อมเลขวิสิตทั้งหมดไปวางในแชทกับ Claude เพื่อปิดผ่าน J2Claim ทีเดียวทั้งกลุ่ม
import { useEffect, useMemo, useState } from 'react';
import { collection, doc, onSnapshot } from 'firebase/firestore';
import { AlertTriangle, CheckCircle2, ClipboardCopy, Lock, ShieldCheck } from 'lucide-react';
import { db } from '../firebase';
import { PageHeader } from '../components/Logo';
import { todayStr } from '../lib/thai';

const PROGRAMS = [
  { key: 'ncd', label: 'คัดกรอง NCD', emoji: '🩺' },
  { key: 'hep', label: 'คัดกรองไวรัสตับอักเสบ B/C', emoji: '🧪' },
  { key: 'iron', label: 'สาวไทยแก้มแดง', emoji: '🌸' },
];
const progOf = (r) => (r.program === 'hep' ? 'hep' : r.program === 'iron' ? 'iron' : 'ncd');
const toDate = (ts) => { try { const d = ts?.toDate ? ts.toDate() : ts ? new Date(ts) : null; return d && !Number.isNaN(d.getTime()) ? d : null; } catch { return null; } };
const isToday = (ts) => { const d = toDate(ts); return !!d && d.toDateString() === new Date().toDateString(); };

const STEPS = [
  { k: 'authen', t: 'เปิดสิทธิ์ Authen (QM smart) ของวันนี้', d: 'ทำวันเดียวกับที่ให้บริการ — ในงานคัดกรองกด “เปิดคิว Authen” หรือใช้ปุ่ม ① ล็อกอิน QM แล้วเปิดสิทธิ์' },
  { k: 'import', t: 'นำเข้า JHCIS', d: 'ในหน้างานคัดกรองกด “นำเข้า JHCIS” — วิสิตต้องเป็นวันที่ให้บริการจริง (ห้ามแก้วันให้ตรงกับวัน Authen)' },
  { k: 'claim', t: 'ดึง Claim Code ลง JHCIS', d: 'รัน claim-visits.bat ที่เครื่อง JHCIS (C:\\nsn-sync) ตรวจซ้ำด้วย list-noclaim.bat ให้เหลือ 0 ราย', cmd: 'claim-visits.bat' },
  { k: 'ready', t: 'ส่งรายการพร้อมปิดสิทธิ์ขึ้นหน้านี้', d: 'รัน closeready-push.bat ที่เครื่อง JHCIS — ตรวจเสร็จสิ้น + มี Claim Code + มียอดเรียกเก็บ + ยังไม่ปิด แล้วแสดงในกรอบ “รายการพร้อมปิดสิทธิ์” ด้านบน', cmd: 'closeready-push.bat' },
  { k: 'close', t: 'ปิดสิทธิ์ใน J2Claim', d: 'กดปุ่ม “ปิดสิทธิ์แบบกลุ่ม” ด้านบน แล้ววางคำสั่งในแชทกับ Claude (ล็อกอิน J2Claim ไว้ก่อน) — หรือทำเองใน J2Claim: ส่ง Claim → ปิดสิทธิ์ส่ง13แฟ้ม สปสช. → ดับเบิลคลิกแถว → กดปุ่ม “ปิดสิทธิ”' },
  { k: 'verify', t: 'ตรวจซ้ำว่าปิดครบ', d: 'รัน closeready-push.bat อีกรอบ — ช่อง “พร้อมปิด” ต้องเป็น 0 และ “🔒 ปิดแล้ว” เพิ่มขึ้น', cmd: 'closeready-push.bat' },
];

export default function DailyClose() {
  const [rows, setRows] = useState(null);
  const day = todayStr();
  const lsKey = `dailyClose:${day}`;
  const [done, setDone] = useState(() => { try { return JSON.parse(localStorage.getItem(lsKey) || '{}'); } catch { return {}; } });
  const [copied, setCopied] = useState('');
  const [dc, setDc] = useState(undefined); // undefined = กำลังโหลด · null = ยังไม่มีข้อมูลวันนี้
  useEffect(() => onSnapshot(doc(db, 'dailyClose', day), (x) => setDc(x.exists() ? x.data() : null), () => setDc(null)), [day]);

  useEffect(() => onSnapshot(collection(db, 'ncdScreenings'), (s) => setRows(s.docs.map((d) => ({ id: d.id, ...d.data() }))), () => setRows([])), []);

  const readyList = useMemo(() => (dc?.ready || []).slice().sort((a, b) => a.v - b.v), [dc]);
  const sumReady = useMemo(() => readyList.reduce((n, x) => n + (Number(x.a) || 0), 0), [readyList]);
  const totalVisits = Object.values(dc?.counts || {}).reduce((n, x) => n + (Number(x) || 0), 0);
  const upd = dc?.updatedAt?.toDate ? dc.updatedAt.toDate() : new Date();
  const ageMin = Math.round((Date.now() - upd.getTime()) / 60000);
  const [bulkCopied, setBulkCopied] = useState(false);
  const [flow, setFlow] = useState(false); // แสดงคำแนะนำ 3 ขั้นหลังกดปุ่มใหญ่
  const openJ2 = () => { // เปิดโปรแกรม J2Claim บนเครื่องนี้ผ่านตัวช่วย j2claim:// (ติดตั้งครั้งเดียวด้วยไฟล์ j2claim-setup.reg)
    try { const a = document.createElement('a'); a.href = 'j2claim://open'; document.body.appendChild(a); a.click(); a.remove(); } catch { /* ไม่เป็นไร */ }
  };
  const closeNow = () => { copyBulk(); openJ2(); setFlow(true); setTimeout(() => setFlow(false), 60000); };
  const copyBulk = () => {
    const txt = `ปิดสิทธิ์แบบกลุ่ม วันที่ ${day} ทั้งหมด ${readyList.length} ราย (ผ่านเงื่อนไข: เสร็จสิ้น + มี Claim Code + มียอดเรียกเก็บ, ยอดรวม ${sumReady.toFixed(2)} บาท)\nวิสิต: ${readyList.map((x) => x.v).join(', ')}\nยืนยันให้ปิดสิทธิ์ทั้งหมดนี้ใน J2Claim ได้เลย`;
    navigator.clipboard?.writeText(txt).catch(() => {}); setBulkCopied(true); setTimeout(() => setBulkCopied(false), 4000);
  };
  const toggle = (k) => setDone((p) => { const n = { ...p, [k]: !p[k] }; try { localStorage.setItem(lsKey, JSON.stringify(n)); } catch { /* ไม่เป็นไร */ } return n; });
  const copy = (t) => { navigator.clipboard?.writeText(t).catch(() => {}); setCopied(t); setTimeout(() => setCopied(''), 1500); };

  const stat = useMemo(() => {
    const out = {};
    PROGRAMS.forEach((p) => { out[p.key] = { screened: 0, imported: 0, pending: 0, error: 0, stale: 0 }; });
    (rows || []).forEach((r) => {
      const o = out[progOf(r)]; const sd = String(r.screenDate || '').slice(0, 10);
      if (sd === day) o.screened += 1;
      if (r.jhcis === 'done') { if (isToday(r.jhcisAt)) { o.imported += 1; if (sd && sd < day) o.stale += 1; } } else if (r.jhcis === 'error') o.error += 1;
      else if (r.jhcis === 'queued' || r.jhcis === 'pending') { o.pending += 1; if (sd && sd < day) o.stale += 1; }
    });
    return out;
  }, [rows, day]);
  const screenToday = PROGRAMS.reduce((n, p) => n + Math.max(0, stat[p.key].imported - stat[p.key].stale), 0); // นำเข้าวันนี้และวันตรวจเป็นวันนี้ (= อยู่ในวิสิตของวันนี้)
  const tot = (k) => PROGRAMS.reduce((n, p) => n + stat[p.key][k], 0);
  const doneCount = STEPS.filter((s) => done[s.k]).length;

  return (
    <div className="space-y-4">
      <PageHeader title="ตรวจสอบบริการและปิดสิทธิ์รายวัน" subtitle={`ประจำวันที่ ${day.split('-').reverse().join('/')} — ให้บริการ · Authen · ปิดสิทธิ์ · Claim Code ต้องเป็นวันเดียวกัน`} />


      <section className={`card space-y-3 p-5 ${dc?.counts?.ready ? 'special-blink !border-4 !border-rose-500' : ''}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-800"><Lock className="h-5 w-5 text-rose-600" /> บริการวันนี้และรายการพร้อมปิดสิทธิ์ (ทุกบริการ จากฐาน JHCIS)</h2>
          {dc?.updatedAt && <span className={`text-xs ${ageMin > 30 ? 'font-bold text-amber-700' : 'text-slate-500'}`}>ข้อมูลเมื่อ {upd.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })} น.{ageMin > 30 ? ' (เก่ากว่า 30 นาที — รีเฟรชก่อนปิด)' : ''}</span>}
        </div>
        {dc === undefined ? <p className="text-sm text-slate-500">กำลังโหลด...</p> : dc === null ? (
          <p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-600">ยังไม่มีข้อมูลของวันนี้ — ที่เครื่อง JHCIS ดับเบิลคลิก <b>closeready-push.bat</b> (โฟลเดอร์ C:\nsn-sync) แล้วหน้านี้จะแสดงรายการให้เอง</p>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl bg-sky-50 p-3 text-sm text-sky-900">
              <span>🏥 <b>วิสิตทั้งหมดของวันนี้ {totalVisits} ราย</b> (ทุกบริการใน JHCIS)</span>
              <span>บริการทั่วไป <b>{Math.max(0, totalVisits - screenToday)}</b> ราย</span>
              <span>งานคัดกรองที่นำเข้าวันนี้ <b>{screenToday}</b> ราย</span>
            </div>
            <div className="grid grid-cols-2 gap-2 text-center sm:grid-cols-5">
              {[['✅ พร้อมปิด', dc.counts?.ready, 'bg-emerald-50 text-emerald-700'], ['💲 ยอดเรียกเก็บ 0', dc.counts?.nomoney, 'bg-amber-50 text-amber-700'], ['⚠️ ไม่มี Claim Code', dc.counts?.noclaim, 'bg-orange-50 text-orange-700'], ['⏳ ยังไม่เสร็จสิ้น', dc.counts?.notdone, 'bg-sky-50 text-sky-700'], ['🔒 ปิดแล้ว', dc.counts?.closed, 'bg-slate-100 text-slate-600']].map(([l, v, t]) => (
                <div key={l} className={`rounded-lg p-2 ${t}`}><div className="text-2xl font-extrabold tabular-nums">{v || 0}</div><div className="text-[11px]">{l}</div></div>
              ))}
            </div>
            {readyList.length > 0 ? (
              <>
                <div className="max-h-56 overflow-y-auto rounded-xl border border-emerald-200">
                  <table className="w-full text-xs">
                    <thead className="sticky top-0 bg-emerald-50 text-left text-emerald-800"><tr><th className="p-2">วิสิต</th><th className="p-2">เวลา</th><th className="p-2">สิทธิ</th><th className="p-2 text-right">ยอดเรียกเก็บ</th></tr></thead>
                    <tbody>{readyList.map((x) => <tr key={x.v} className="border-t border-emerald-100"><td className="p-2 font-mono">{x.v}</td><td className="p-2">{x.t}</td><td className="p-2">{x.r || '-'}</td><td className="p-2 text-right tabular-nums">{Number(x.a).toFixed(2)}</td></tr>)}</tbody>
                  </table>
                </div>
                <button type="button" onClick={closeNow} className="flex w-full items-center justify-center gap-3 rounded-2xl bg-gradient-to-r from-rose-600 to-orange-500 px-4 py-4 text-white shadow-lg transition hover:brightness-110 active:scale-[0.99]">
                  <Lock className="h-8 w-8 shrink-0" />
                  <span className="text-left leading-tight"><span className="block text-xl font-extrabold">ปิดสิทธิ์ทั้งหมด {readyList.length} ราย</span><span className="block text-sm font-medium text-white/90">กดปุ่มเดียว: เปิด J2Claim + คัดลอกคำสั่งให้ Claude (ยอดรวม {sumReady.toFixed(2)} บาท)</span></span>
                </button>
                {flow && (
                  <ol className="space-y-1.5 rounded-xl border-2 border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-900" role="status">
                    <li><b>① J2Claim กำลังเปิดบนเครื่องนี้</b> — ล็อกอินให้เรียบร้อยและเปิดหน้า “ปิดสิทธิ ส่ง 13 แฟ้ม สปสช.” ทิ้งไว้ (ถ้าเปิดอยู่แล้วข้ามได้)</li>
                    <li><b>② คัดลอกคำสั่งแล้ว</b> — ไปที่แชทกับ Claude กด <b>Ctrl+V</b> แล้วส่ง</li>
                    <li><b>③ Claude ปิดสิทธิ์ให้ครบ {readyList.length} ราย</b> แล้วรายงานผล — ระหว่างนั้นอย่าขยับเมาส์</li>
                    <li className="text-xs text-emerald-800">ถ้า J2Claim ไม่เปิดเอง: ยังไม่ได้ติดตั้งตัวช่วย (ดูปุ่ม “ติดตั้งตัวช่วยเปิด J2Claim” ด้านล่าง) หรือเปิดจากไอคอนบนเดสก์ท็อปเองก็ได้ คำสั่งถูกคัดลอกไว้แล้ว</li>
                  </ol>
                )}
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <button type="button" onClick={openJ2} className="btn btn-outline !py-1 text-xs">เปิด J2Claim อย่างเดียว</button>
                  <button type="button" onClick={copyBulk} className="btn btn-outline !py-1 text-xs">{bulkCopied ? 'คัดลอกคำสั่งแล้ว' : 'คัดลอกคำสั่งอย่างเดียว'}</button>
                  <a className="text-sky-700 underline" href={`${import.meta.env.BASE_URL}j2claim-setup.reg`} download>ติดตั้งตัวช่วยเปิด J2Claim (ครั้งแรก ดับเบิลคลิกไฟล์ → กด “ใช่/Yes”)</a>
                </div>
                <p className="text-xs text-slate-500">ปิดเฉพาะรายที่เสร็จสิ้น + มี Claim Code + มียอดเรียกเก็บ และวันให้บริการเป็นวันนี้ — การปิดสิทธิ์ส่งข้อมูลไป สปสช. ย้อนคืนไม่ได้ ตรวจรายการในตารางก่อนกดทุกครั้ง</p>
              </>
            ) : <p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-600">ตอนนี้ยังไม่มีรายที่พร้อมปิดสิทธิ์ (ต้องเสร็จสิ้น + มี Claim Code + มียอดเรียกเก็บ)</p>}
            {(dc.counts?.nomoney > 0 || dc.counts?.noclaim > 0) && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                {dc.counts?.noclaim > 0 && <div>⚠️ วิสิต {(dc.noclaim || []).map((x) => x.v).join(', ')} <b>ยังไม่มี Claim Code</b> — รัน claim-visits.bat ก่อน</div>}
                {dc.counts?.nomoney > 0 && <div>💲 วิสิต {(dc.nomoney || []).map((x) => x.v).join(', ')} เสร็จสิ้นและมี Claim Code แต่<b>ยอดเรียกเก็บเป็น 0/ว่าง</b> — ไม่รวมในปุ่มกลุ่ม ตรวจในฐาน JHCIS ก่อน</div>}
              </div>
            )}
          </>
        )}
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
          <span>รีเฟรชรายการ: ที่เครื่อง JHCIS ดับเบิลคลิก</span>
          <button type="button" onClick={() => copy('closeready-push.bat')} className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 font-mono text-slate-700 hover:bg-slate-200"><ClipboardCopy className="h-3 w-3" /> {copied === 'closeready-push.bat' ? 'คัดลอกแล้ว' : 'closeready-push.bat'}</button>
        </div>
      </section>

      <section className="card space-y-3 p-5">
        <h2 className="flex items-center gap-2 text-lg font-bold text-slate-800"><ShieldCheck className="h-5 w-5 text-emerald-600" /> ตรวจสอบบริการวันนี้ (ทุกโครงการคัดกรอง)</h2>
        {!rows ? <p className="text-sm text-slate-500">กำลังโหลด...</p> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="border-b text-left text-xs text-slate-500"><th className="py-2 pr-3">โครงการ</th><th className="px-2 text-right">ตรวจวันนี้</th><th className="px-2 text-right">นำเข้า JHCIS วันนี้</th><th className="px-2 text-right">ค้าง/ในคิว</th><th className="px-2 text-right">ผิดพลาด</th><th className="px-2 text-right">วันตรวจไม่ใช่วันนี้</th></tr></thead>
              <tbody>
                {PROGRAMS.map((p) => { const s = stat[p.key]; return (
                  <tr key={p.key} className="border-b last:border-0">
                    <td className="py-2 pr-3 font-semibold">{p.emoji} {p.label}</td>
                    <td className="px-2 text-right tabular-nums">{s.screened}</td>
                    <td className="px-2 text-right tabular-nums font-bold text-emerald-700">{s.imported}</td>
                    <td className={`px-2 text-right tabular-nums ${s.pending ? 'font-bold text-amber-700' : ''}`}>{s.pending}</td>
                    <td className={`px-2 text-right tabular-nums ${s.error ? 'font-bold text-red-700' : ''}`}>{s.error}</td>
                    <td className={`px-2 text-right tabular-nums ${s.stale ? 'font-bold text-red-700' : ''}`}>{s.stale}</td>
                  </tr>); })}
                <tr className="bg-slate-50 font-bold"><td className="py-2 pr-3">รวม</td><td className="px-2 text-right tabular-nums">{tot('screened')}</td><td className="px-2 text-right tabular-nums text-emerald-700">{tot('imported')}</td><td className="px-2 text-right tabular-nums">{tot('pending')}</td><td className="px-2 text-right tabular-nums">{tot('error')}</td><td className="px-2 text-right tabular-nums">{tot('stale')}</td></tr>
              </tbody>
            </table>
          </div>
        )}
        {tot('stale') > 0 && (
          <div className="flex items-start gap-2 rounded-xl border-2 border-red-300 bg-red-50 p-3 text-xs text-red-900" role="alert">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>มี <b>{tot('stale')}</b> รายที่วันที่ตรวจไม่ใช่วันนี้ — ปิดสิทธิ์ย้อนหลังไม่ได้ในวันนี้ ให้เปิด Authen และนำเข้าในวันที่ตรวจจริงตั้งแต่ครั้งหน้า (ระบบไม่แก้วันให้บริการให้ตรงกับวัน Authen)</span>
          </div>
        )}
        <p className="text-xs text-slate-500">ตัวเลขมาจากรายการคัดกรองในระบบนี้ ส่วนสถานะ “เสร็จสิ้น/ปิดสิทธิ์แล้ว” ของแต่ละวิสิตอยู่ในฐาน JHCIS — ดูด้วย ready-to-close.bat ตามขั้นตอนด้านล่าง</p>
      </section>

      <section className="card space-y-3 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-slate-800">ขั้นตอนประจำวัน</h2>
          <span className={`rounded-full px-3 py-1 text-xs font-bold ${doneCount === STEPS.length ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>ทำแล้ว {doneCount}/{STEPS.length} ขั้น (จำเฉพาะเครื่องนี้ รีเซ็ตทุกวัน)</span>
        </div>
        <ol className="space-y-2">
          {STEPS.map((s, i) => (
            <li key={s.k} className={`flex items-start gap-3 rounded-xl border p-3 ${done[s.k] ? 'border-emerald-200 bg-emerald-50' : 'border-slate-200 bg-white'}`}>
              <button type="button" onClick={() => toggle(s.k)} aria-label={`ทำขั้นที่ ${i + 1} แล้ว`} aria-pressed={!!done[s.k]}
                className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 text-sm font-bold ${done[s.k] ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-slate-300 text-slate-500'}`}>
                {done[s.k] ? <CheckCircle2 className="h-4 w-4" /> : i + 1}
              </button>
              <div className="min-w-0 flex-1">
                <div className="font-semibold text-slate-800">{s.t}</div>
                <div className="text-xs text-slate-600">{s.d}</div>
                {s.cmd && <button type="button" onClick={() => copy(s.cmd)} className="mt-1 inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-700 hover:bg-slate-200"><ClipboardCopy className="h-3 w-3" /> {copied === s.cmd ? 'คัดลอกแล้ว' : s.cmd}</button>}
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
        <b>ข้อควรจำ</b>
        <ul className="ml-4 mt-1 list-disc space-y-1">
          <li>การปิดสิทธิ์ส่งข้อมูลไป สปสช. และย้อนคืนไม่ได้ — ปิดเฉพาะวิสิตที่วันให้บริการเป็นวันนี้จริง</li>
          <li>J2Claim แสดงเฉพาะรายการของวันนี้ และปิดได้เฉพาะวิสิตสถานะ “เสร็จสิ้น” (รายที่ยัง “อยู่ในคิว” ปิดไม่ได้)</li>
          <li>ค่า seq / authenCode ที่เขียนลงวิสิตมาจากเซิร์ฟเวอร์ สปสช. เท่านั้น ห้ามกรอกหรือแก้เอง</li>
          <li>รหัสผ่านทุกชนิดกรอกเองในโปรแกรม ไม่พิมพ์ในแชท</li>
        </ul>
      </section>
    </div>
  );
}
