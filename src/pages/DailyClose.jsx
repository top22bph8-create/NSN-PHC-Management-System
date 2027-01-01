// ตรวจสอบบริการและปิดสิทธิ์รายวัน
// หลักการ สปสช.: ให้บริการ · เปิด Authen · ปิดสิทธิ์ · Claim Code ต้องเป็นวันเดียวกัน
// รายการ "พร้อมปิดสิทธิ์" มาจากเครื่อง JHCIS (closeready-push.bat → Cloud Function ingestCloseReady → dailyClose/{วันที่}) ไม่มีชื่อ/เลขบัตร
// การปิดสิทธิ์จริงทำในโปรแกรม J2Claim บนเครื่อง JHCIS (ส่งข้อมูลไป สปสช. ย้อนคืนไม่ได้) — ปุ่มใหญ่เปิด J2Claim + คัดลอกคำสั่งพร้อมเลขวิสิต
// ไปวางในแชทกับ Claude เพื่อปิดทีละรายจนครบ จึงไม่ปิดอัตโนมัติจากหน้าเว็บโดยที่ผู้อำนวยการไม่ได้สั่ง
// บริการทั่วไป (ไม่ใช่คัดกรอง) = วิสิตทั้งหมดของวันนี้ใน JHCIS − งานคัดกรองที่นำเข้าวันนี้ และแสดงรายละเอียดจาก serviceStats/{วันนี้} (ซิงก์รายวันจาก JHCIS)
import { useEffect, useMemo, useState } from 'react';
import { collection, doc, onSnapshot } from 'firebase/firestore';
import { AlertTriangle, ClipboardCopy, Lock, ShieldCheck } from 'lucide-react';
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
const top = (o, n = 5) => Object.entries(o || {}).sort((a, b) => b[1] - a[1]).slice(0, n);

const STEPS = [
  ['เปิดสิทธิ์ Authen (QM smart) ของวันนี้', 'ทำวันเดียวกับที่ให้บริการ — ในงานคัดกรองกด “เปิดคิว Authen”'],
  ['นำเข้า JHCIS', 'ในหน้างานคัดกรองกด “นำเข้า JHCIS” — วิสิตต้องเป็นวันที่ให้บริการจริง'],
  ['ดึง Claim Code ลง JHCIS', 'รัน claim-visits.bat ที่เครื่อง JHCIS (C:\\nsn-sync)'],
  ['ส่งรายการพร้อมปิดสิทธิ์ขึ้นหน้านี้', 'รัน closeready-push.bat ที่เครื่อง JHCIS'],
  ['กดปุ่มใหญ่ “ปิดสิทธิ์”', 'J2Claim เปิดขึ้น → วางคำสั่งในแชท Claude (Ctrl+V) → Claude ปิดให้ครบ'],
  ['ตรวจซ้ำ', 'รัน closeready-push.bat อีกรอบ — ช่อง “พร้อมปิด” ต้องเป็น 0'],
];

const Card = ({ v, l, t }) => <div className={`rounded-xl p-3 text-center ${t}`}><div className="text-3xl font-extrabold tabular-nums">{v ?? 0}</div><div className="text-xs">{l}</div></div>;

export default function DailyClose() {
  const day = todayStr();
  const [rows, setRows] = useState(null);
  const [dc, setDc] = useState(undefined); // undefined = กำลังโหลด · null = ยังไม่มีข้อมูลวันนี้
  const [ss, setSs] = useState(null); // serviceStats/{วันนี้}
  const [copied, setCopied] = useState('');
  const [bulkCopied, setBulkCopied] = useState(false);
  const [sent, setSent] = useState(false);

  useEffect(() => onSnapshot(collection(db, 'ncdScreenings'), (s) => setRows(s.docs.map((d) => ({ id: d.id, ...d.data() }))), () => setRows([])), []);
  useEffect(() => onSnapshot(doc(db, 'dailyClose', day), (x) => setDc(x.exists() ? x.data() : null), () => setDc(null)), [day]);
  useEffect(() => onSnapshot(doc(db, 'serviceStats', day), (x) => setSs(x.exists() ? x.data() : null), () => setSs(null)), [day]);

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
  // งานคัดกรองที่นำเข้าวันนี้และวันตรวจเป็นวันนี้ = อยู่ในวิสิตของวันนี้
  const screenToday = PROGRAMS.reduce((n, p) => n + Math.max(0, stat[p.key].imported - stat[p.key].stale), 0);

  const c = dc?.counts || {};
  const totalVisits = Object.values(c).reduce((n, x) => n + (Number(x) || 0), 0);
  const general = Math.max(0, totalVisits - screenToday);
  const readyList = useMemo(() => (dc?.ready || []).slice().sort((a, b) => a.v - b.v), [dc]);
  const sumReady = useMemo(() => readyList.reduce((n, x) => n + (Number(x.a) || 0), 0), [readyList]);
  const upd = toDate(dc?.updatedAt);
  const ageMin = upd ? Math.round((Date.now() - upd.getTime()) / 60000) : 0;

  const copy = (t) => { navigator.clipboard?.writeText(t).catch(() => {}); setCopied(t); setTimeout(() => setCopied(''), 1500); };
  const cmdText = () => `ปิดสิทธิ์แบบกลุ่ม วันที่ ${day} ทั้งหมด ${readyList.length} ราย (ผ่านเงื่อนไข: เสร็จสิ้น + มี Claim Code + ยังไม่ปิด)\nวิสิต: ${readyList.map((x) => x.v).join(', ')}\nยืนยันให้ปิดสิทธิ์ทั้งหมดนี้ใน J2Claim ได้เลย`;
  const launch = (href) => { try { const a = document.createElement('a'); a.href = href; document.body.appendChild(a); a.click(); a.remove(); } catch { /* ไม่เป็นไร */ } };
  const openJ2 = () => launch('j2claim://open'); // เปิด J2Claim อย่างเดียว (j2claim-setup.reg)
  // ปุ่มหลัก: สั่งโปรแกรมบนเครื่อง (j2claim-autoclose.ps1) เปิด J2Claim หน้าปิดสิทธิ์ แล้วกดปุ่ม "ปิดสิทธิ" เฉพาะรายที่ระบุ — ติดตั้งครั้งเดียวด้วย j2claim-auto-setup.reg
  const skipList = [...(dc?.notdone || []), ...(dc?.noclaim || [])].map((x) => x.v); // รายที่เว็บรู้ว่ายังไม่พร้อม — สคริปต์จะข้าม นอกนั้นที่ปุ่มปิดสิทธิ์กดได้และเป็นของวันนี้ = ปิดทั้งหมด
  const autoUrl = () => `j2claimauto://close?d=${day}&x=${skipList.join(',')}`;
  const copyCmd = () => { navigator.clipboard?.writeText(cmdText()).catch(() => {}); setBulkCopied(true); setTimeout(() => setBulkCopied(false), 4000); };
  const closeNow = () => { launch(autoUrl()); setSent(true); setTimeout(() => setSent(false), 90000); };

  const ssTime = toDate(ss?.updatedAt);
  const rightTop = top(ss?.byRight, 6); const dxTop = (ss?.topDx || []).slice(0, 6);

  return (
    <div className="space-y-4">
      <PageHeader title="ตรวจสอบบริการและปิดสิทธิ์รายวัน" subtitle={`ประจำวันที่ ${day.split('-').reverse().join('/')}`} />

      {/* 1) ปุ่มเดียว */}
      <section className={`card space-y-3 p-5 ${readyList.length ? 'special-blink !border-4 !border-rose-500' : ''}`}>
        {dc === undefined ? <p className="text-sm text-slate-500">กำลังโหลด...</p> : dc === null ? (
          <div className="space-y-2 text-center">
            <div className="text-lg font-bold text-slate-700">ยังไม่มีข้อมูลของวันนี้</div>
            <p className="text-sm text-slate-500">ที่เครื่อง JHCIS ดับเบิลคลิก <b>closeready-push.bat</b> แล้วรีเฟรชหน้านี้</p>
            <button type="button" onClick={() => copy('closeready-push.bat')} className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-1 font-mono text-xs text-slate-700 hover:bg-slate-200"><ClipboardCopy className="h-3 w-3" /> {copied === 'closeready-push.bat' ? 'คัดลอกแล้ว' : 'closeready-push.bat'}</button>
          </div>
        ) : readyList.length > 0 ? (
          <>
            <button type="button" onClick={closeNow} className="flex w-full items-center justify-center gap-4 rounded-2xl bg-gradient-to-r from-rose-600 to-orange-500 px-4 py-6 text-white shadow-xl transition hover:brightness-110 active:scale-[0.99]">
              <Lock className="h-12 w-12 shrink-0" />
              <span className="text-left leading-tight"><span className="block text-3xl font-extrabold">ปิดสิทธิ์ {readyList.length} ราย</span><span className="block text-base font-medium text-white/90">กดที่นี่ · เปิด J2Claim แล้วปิดสิทธิ์ให้อัตโนมัติ</span></span>
            </button>
            {sent && (
              <div className="rounded-xl border-2 border-emerald-400 bg-emerald-50 p-3 text-center text-lg font-bold text-emerald-900" role="status">
                ✅ ส่งคำสั่งให้โปรแกรมบนเครื่องแล้ว — ถ้าเบราว์เซอร์ถาม ให้กด "เปิด"
                <div className="mt-1 text-sm font-normal text-emerald-800">จะมีหน้าต่างให้กด OK แล้ว <b>อย่าขยับเมาส์</b> จนกว่าจะขึ้นว่าเสร็จ · ยังไม่ได้ติดตั้งครั้งแรก? ใช้ลิงก์ด้านล่าง</div>
              </div>
            )}
            <div className="flex flex-wrap items-center justify-center gap-3 text-xs text-slate-500">
              <button type="button" onClick={openJ2} className="underline hover:text-slate-700">เปิด J2Claim อย่างเดียว</button>
              <a className="underline hover:text-slate-700" href={`${import.meta.env.BASE_URL}j2claim-auto-setup.reg`} download>ติดตั้งปุ่มปิดสิทธิ์อัตโนมัติ (ครั้งแรก)</a>
              <button type="button" onClick={copyCmd} className="underline hover:text-slate-700">{bulkCopied ? 'คัดลอกแล้ว' : 'คัดลอกคำสั่งไปให้ Claude ปิดให้'}</button>
              <a className="underline hover:text-slate-700" href={`${import.meta.env.BASE_URL}j2claim-setup.reg`} download>ติดตั้งตัวช่วยเปิด J2Claim (ครั้งแรก)</a>
            </div>
          </>
        ) : (
          <div className="space-y-1 text-center">
            <div className="text-lg font-bold text-slate-700">ตอนนี้ยังไม่มีรายที่พร้อมปิดสิทธิ์</div>
            <p className="text-sm text-slate-500">ต้องเสร็จสิ้น + มี Claim Code + มียอดเรียกเก็บ — ดูสาเหตุในตารางด้านล่าง</p>
          </div>
        )}
        {upd && <div className={`text-center text-xs ${ageMin > 30 ? 'font-bold text-amber-700' : 'text-slate-400'}`}>ข้อมูลเมื่อ {upd.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })} น.{ageMin > 30 ? ' (เก่ากว่า 30 นาที — รัน closeready-push.bat อีกรอบก่อนปิด)' : ''}</div>}
      </section>

      {/* 2) ตัวเลขวันนี้ — บริการทั่วไป + คัดกรอง + สถานะปิดสิทธิ์ */}
      {dc && (
        <section className="card space-y-3 p-5">
          <h2 className="text-lg font-bold text-slate-800">🏥 บริการวันนี้ทั้งหมด (จากฐาน JHCIS)</h2>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
            <Card v={totalVisits} l="วิสิตทั้งหมดวันนี้" t="bg-sky-50 text-sky-800" />
            <Card v={general} l="บริการทั่วไป (ไม่ใช่คัดกรอง)" t="bg-indigo-50 text-indigo-800" />
            <Card v={screenToday} l="งานคัดกรองที่นำเข้าวันนี้" t="bg-violet-50 text-violet-800" />
            <Card v={c.ready} l="✅ พร้อมปิดสิทธิ์" t="bg-emerald-50 text-emerald-700" />
            <Card v={c.closed} l="🔒 ปิดสิทธิ์แล้ว" t="bg-slate-100 text-slate-600" />
            <Card v={c.notdone} l="⏳ ยังไม่เสร็จสิ้น" t="bg-amber-50 text-amber-700" />
          </div>
          {(c.nomoney > 0 || c.noclaim > 0) && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              {c.noclaim > 0 && <div>⚠️ วิสิต {(dc.noclaim || []).map((x) => x.v).join(', ')} <b>ยังไม่มี Claim Code</b> — รัน claim-visits.bat</div>}
              {c.nomoney > 0 && <div>💲 วิสิต {(dc.nomoney || []).map((x) => x.v).join(', ')} เสร็จสิ้น+มี Claim Code แต่<b>ยอดเรียกเก็บ 0/ว่าง</b> — ไม่รวมในปุ่ม ตรวจใน JHCIS ก่อน</div>}
            </div>
          )}
          {readyList.length > 0 && (
            <div className="max-h-56 overflow-y-auto rounded-xl border border-emerald-200">
              <table className="w-full text-xs">
                <thead className="sticky top-0 bg-emerald-50 text-left text-emerald-800"><tr><th className="p-2">วิสิตที่พร้อมปิด</th><th className="p-2">เวลา</th><th className="p-2">สิทธิ</th><th className="p-2 text-right">ยอดเรียกเก็บ</th></tr></thead>
                <tbody>{readyList.map((x) => <tr key={x.v} className="border-t border-emerald-100"><td className="p-2 font-mono">{x.v}</td><td className="p-2">{x.t}</td><td className="p-2">{x.r || '-'}</td><td className="p-2 text-right tabular-nums">{Number(x.a).toFixed(2)}</td></tr>)}</tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* 3) รายงานบริการทั่วไปวันนี้ จากการซิงก์รายวัน */}
      <section className="card space-y-3 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-slate-800">📊 รายงานบริการทั่วไปวันนี้ (ดึงจาก JHCIS รายวัน)</h2>
          {ssTime && <span className="text-xs text-slate-400">ซิงก์เมื่อ {ssTime.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })} น.</span>}
        </div>
        {!ss ? <p className="text-sm text-slate-500">ยังไม่มีข้อมูลซิงก์ของวันนี้ — ที่หน้า “รายงานสถานะการให้บริการของ รพ.สต.” กด “ประมวลผลทันที” หรือรอรอบซิงก์อัตโนมัติ</p> : (
          <>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <Card v={ss.visits} l="ครั้งที่รับบริการ" t="bg-sky-50 text-sky-800" />
              <Card v={ss.persons} l="จำนวนคน" t="bg-indigo-50 text-indigo-800" />
              <Card v={ss.anc} l="ฝากครรภ์" t="bg-pink-50 text-pink-700" />
              <Card v={Object.values(ss.vaccines || {}).reduce((n, x) => n + (Number(x) || 0), 0)} l="ฉีดวัคซีน" t="bg-emerald-50 text-emerald-700" />
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              <div className="rounded-xl bg-slate-50 p-3 text-sm"><div className="mb-1 text-xs font-bold text-slate-500">ตามสิทธิ</div>{rightTop.length ? rightTop.map(([k, n]) => <div key={k} className="flex justify-between"><span className="truncate">{k}</span><b className="tabular-nums">{n}</b></div>) : <span className="text-slate-400">-</span>}</div>
              <div className="rounded-xl bg-slate-50 p-3 text-sm"><div className="mb-1 text-xs font-bold text-slate-500">โรค/วินิจฉัยที่พบบ่อย</div>{dxTop.length ? dxTop.map((x) => <div key={x.code} className="flex justify-between gap-2"><span className="truncate" title={x.name}>{x.code} {x.name}</span><b className="tabular-nums">{x.n}</b></div>) : <span className="text-slate-400">-</span>}</div>
            </div>
            <p className="text-xs text-slate-500">รายงานเต็ม (รายวัน/เดือน/ปี) ดูที่ “รายงานสถานะการให้บริการของ รพ.สต.”</p>
          </>
        )}
      </section>

      {/* 4) รายละเอียด (พับไว้) */}
      <details className="card p-5">
        <summary className="flex cursor-pointer items-center gap-2 text-base font-bold text-slate-700"><ShieldCheck className="h-5 w-5 text-emerald-600" /> ตรวจสอบงานคัดกรองวันนี้ (NCD / Hep / สาวไทยแก้มแดง)</summary>
        {!rows ? <p className="mt-2 text-sm text-slate-500">กำลังโหลด...</p> : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="border-b text-left text-xs text-slate-500"><th className="py-2 pr-3">โครงการ</th><th className="px-2 text-right">ตรวจวันนี้</th><th className="px-2 text-right">นำเข้า JHCIS วันนี้</th><th className="px-2 text-right">ค้าง/ในคิว</th><th className="px-2 text-right">ผิดพลาด</th><th className="px-2 text-right">วันตรวจไม่ใช่วันนี้</th></tr></thead>
              <tbody>
                {PROGRAMS.map((p) => { const s = stat[p.key]; return (
                  <tr key={p.key} className="border-b last:border-0">
                    <td className="py-2 pr-3 font-semibold">{p.emoji} {p.label}</td>
                    <td className="px-2 text-right tabular-nums">{s.screened}</td>
                    <td className="px-2 text-right font-bold tabular-nums text-emerald-700">{s.imported}</td>
                    <td className={`px-2 text-right tabular-nums ${s.pending ? 'font-bold text-amber-700' : ''}`}>{s.pending}</td>
                    <td className={`px-2 text-right tabular-nums ${s.error ? 'font-bold text-red-700' : ''}`}>{s.error}</td>
                    <td className={`px-2 text-right tabular-nums ${s.stale ? 'font-bold text-red-700' : ''}`}>{s.stale}</td>
                  </tr>); })}
              </tbody>
            </table>
          </div>
        )}
        {tot('stale') > 0 && (
          <div className="mt-3 flex items-start gap-2 rounded-xl border-2 border-red-300 bg-red-50 p-3 text-xs text-red-900" role="alert">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>มี <b>{tot('stale')}</b> รายที่วันที่ตรวจไม่ใช่วันนี้ — ปิดสิทธิ์ย้อนหลังข้ามวันไม่ได้ ให้เปิด Authen และนำเข้าในวันที่ตรวจจริงตั้งแต่ครั้งหน้า</span>
          </div>
        )}
      </details>

      <details className="card p-5">
        <summary className="cursor-pointer text-base font-bold text-slate-700">ขั้นตอนประจำวัน และข้อควรจำ</summary>
        <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm text-slate-700">{STEPS.map(([t, d]) => <li key={t}><b>{t}</b> — <span className="text-slate-500">{d}</span></li>)}</ol>
        <ul className="ml-4 mt-3 list-disc space-y-1 text-xs text-amber-900">
          <li>การปิดสิทธิ์ส่งข้อมูลไป สปสช. และย้อนคืนไม่ได้ — ปิดเฉพาะวิสิตที่วันให้บริการเป็นวันนี้จริง</li>
          <li>J2Claim ปิดได้เฉพาะวิสิตสถานะ “เสร็จสิ้น” ของวันนี้ (รายที่ยัง “อยู่ในคิว” ปิดไม่ได้)</li>
          <li>ค่า seq / authenCode ที่เขียนลงวิสิตมาจากเซิร์ฟเวอร์ สปสช. เท่านั้น ห้ามกรอกหรือแก้เอง</li>
          <li>รหัสผ่านทุกชนิดกรอกเองในโปรแกรม ไม่พิมพ์ในแชท</li>
        </ul>
      </details>
    </div>
  );
}
