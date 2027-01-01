// ตรวจสอบบริการและปิดสิทธิ์รายวัน
// หลักการ สปสช.: ให้บริการ · เปิด Authen · ปิดสิทธิ์ · Claim Code ต้องเป็นวันเดียวกัน
// หน้านี้ "ตรวจสอบ" งานคัดกรองทุกโครงการ (NCD / Hep / สาวไทยแก้มแดง) ที่นำเข้า JHCIS วันนี้ จากข้อมูลจริงในระบบ
// แล้วพาทำขั้นตอนปิดสิทธิ์ต่อ — การปิดสิทธิ์จริงทำในโปรแกรม J2Claim บนเครื่อง JHCIS (ส่งข้อมูลไป สปสช. ย้อนคืนไม่ได้)
// จึงไม่ปิดอัตโนมัติจากหน้าเว็บ ผู้อำนวยการสั่ง/ยืนยันทุกรอบ
import { useEffect, useMemo, useState } from 'react';
import { collection, onSnapshot } from 'firebase/firestore';
import { AlertTriangle, CheckCircle2, ClipboardCopy, ShieldCheck } from 'lucide-react';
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
  { k: 'ready', t: 'ตรวจว่ารายไหนพร้อมปิดสิทธิ์', d: 'รัน ready-to-close.bat — ต้องเป็น “✅ พร้อมปิดสิทธิ์” (เสร็จสิ้น + มี Claim Code + ยังไม่ปิด)', cmd: 'ready-to-close.bat' },
  { k: 'close', t: 'ปิดสิทธิ์ใน J2Claim', d: 'เมนู ส่ง Claim → ปิดสิทธิ์ส่ง13แฟ้ม สปสช. → ดับเบิลคลิกแถวที่ “เสร็จสิ้น” → กดปุ่ม “ปิดสิทธิ” (หรือสั่ง Claude ในแชทว่า “ปิดสิทธิ์” แล้วยืนยันรายการ)' },
  { k: 'verify', t: 'ตรวจซ้ำว่าปิดครบ', d: 'รัน ready-to-close.bat อีกรอบ — รายที่ปิดแล้วต้องขึ้น “🔒 ปิดสิทธิ์แล้ว”', cmd: 'ready-to-close.bat' },
];

export default function DailyClose() {
  const [rows, setRows] = useState(null);
  const day = todayStr();
  const lsKey = `dailyClose:${day}`;
  const [done, setDone] = useState(() => { try { return JSON.parse(localStorage.getItem(lsKey) || '{}'); } catch { return {}; } });
  const [copied, setCopied] = useState('');

  useEffect(() => onSnapshot(collection(db, 'ncdScreenings'), (s) => setRows(s.docs.map((d) => ({ id: d.id, ...d.data() }))), () => setRows([])), []);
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
  const tot = (k) => PROGRAMS.reduce((n, p) => n + stat[p.key][k], 0);
  const doneCount = STEPS.filter((s) => done[s.k]).length;

  return (
    <div className="space-y-4">
      <PageHeader title="ตรวจสอบบริการและปิดสิทธิ์รายวัน" subtitle={`ประจำวันที่ ${day.split('-').reverse().join('/')} — ให้บริการ · Authen · ปิดสิทธิ์ · Claim Code ต้องเป็นวันเดียวกัน`} />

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
