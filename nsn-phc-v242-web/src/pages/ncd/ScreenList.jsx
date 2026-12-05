// รายการผลคัดกรอง: จัดกลุ่มเป็นการ์ด "รายวัน" / "รายหมู่บ้าน" (กดขยายดูรายชื่อ) และปุ่ม "รายชื่อทั้งหมด" + รายงานประจำวัน
import { useMemo, useState } from 'react';
import { BadgeCheck, CalendarDays, ChevronDown, ClipboardList, Copy, ListOrdered, MapPinned, Pencil, Printer, Trash2 } from 'lucide-react';
import { fmtDate, todayStr } from '../../lib/thai';
import { Badge, Modal } from '../../components/ui';
import { feeStatus } from '../../lib/ncdScreen';
import { OVL } from './NcdTools';
import { printOne } from './PrintForms';
import VillageReport from './VillageReport';

const OV = { normal: 'bg-emerald-100 text-emerald-800', risk: 'bg-yellow-100 text-yellow-800', suspect: 'bg-red-100 text-red-800' };
const DOT = { normal: 'bg-emerald-500', risk: 'bg-amber-400', suspect: 'bg-red-500' };
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const count = (rows) => { const c = { total: rows.length, normal: 0, risk: 0, suspect: 0 }; rows.forEach((r) => { if (c[r.overall] != null) c[r.overall] += 1; }); return c; };
const authenTxt = (r) => (r.authen?.status === 'opened' ? 'เปิดสิทธิ์แล้ว' : r.authen?.status === 'requested' ? 'รอเปิดสิทธิ์' : r.authen?.status === 'cancelled' ? 'ยกเลิก' : '-');
const jhTxt = (r) => (r.jhcis === 'done' ? 'นำเข้าแล้ว' : r.jhcis === 'queued' ? 'อยู่ในคิว' : 'รอนำเข้า');

function Chips({ c }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold">
      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-700">{c.total} ราย</span>
      {['normal', 'risk', 'suspect'].map((k) => !!c[k] && <span key={k} className={`rounded-full px-2 py-0.5 ${OV[k]}`}>{OVL[k]} {c[k]}</span>)}
    </div>
  );
}

function IconBtn({ label, onClick, tone = 'slate', children }) {
  const t = { slate: 'text-slate-600 hover:bg-slate-100 hover:text-slate-900', sky: 'text-sky-600 hover:bg-sky-50', amber: 'text-amber-600 hover:bg-amber-50', red: 'text-red-500 hover:bg-red-50', green: 'text-emerald-600 hover:bg-emerald-50' }[tone];
  return <button type="button" aria-label={label} title={label} onClick={onClick} className={`grid h-9 w-9 place-items-center rounded-xl bg-white shadow-sm ring-1 ring-slate-200 transition active:scale-95 ${t}`}>{children}</button>;
}

function Person({ r, a }) {
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl bg-white p-2.5 ring-1 ring-slate-100">
      <span className={`h-9 w-1.5 shrink-0 rounded-full ${DOT[r.overall] || 'bg-slate-300'}`} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <b className="text-sm">{r.name}</b><Badge className={OV[r.overall]}>{OVL[r.overall]}</Badge>
          {r.authen?.status === 'requested' && <Badge className="bg-sky-100 text-sky-800">รอเปิดสิทธิ์</Badge>}
          {r.authen?.status === 'opened' && <Badge className="bg-emerald-100 text-emerald-800">เปิดสิทธิ์แล้ว</Badge>}
          {r.source === 'asm' && <Badge className={r.review === 'approved' ? 'bg-sky-100 text-sky-800' : 'bg-violet-100 text-violet-800'}>อสม. {r.asmName || ''}{r.review === 'approved' ? ' · ตรวจแล้ว' : ' · รอตรวจ'}</Badge>}
          {r.jhcis === 'queued' ? <Badge className="bg-sky-100 text-sky-800">อยู่ในคิว JHCIS</Badge> : r.jhcis !== 'done' && <Badge className="bg-slate-100 text-slate-600">รอส่ง JHCIS</Badge>}
          {feeStatus(r).eligible && <Badge className="bg-emerald-100 text-emerald-800">พร้อมคิด 12001</Badge>}
        </div>
        <div className="text-xs text-slate-600">{r.sex === 'M' ? 'ชาย' : 'หญิง'} {r.age} ปี · ม.{r.villageNo || '-'} · {fmtDate(r.screenDate)} · ความดัน {r.bpSys}/{r.bpDia}{r.glucose ? ` · น้ำตาล ${r.glucose} (${r.fasting ? 'อด' : 'ไม่อด'})` : ''}{r.bmi ? ` · BMI ${r.bmi}` : ''}</div>
        {!!r.risks?.length && <div className="text-xs text-slate-500">ปัจจัยเสี่ยง: {r.risks.join(', ')}</div>}
      </div>
      <div className="flex items-center gap-1.5">
        {r.source === 'asm' && r.review !== 'approved' && <IconBtn label="ตรวจแล้ว" tone="green" onClick={() => a.approve(r)}><BadgeCheck className="h-4 w-4" /></IconBtn>}
        {r.program !== 'iron' && <IconBtn label="พิมพ์แบบคัดกรองของรายนี้" tone="sky" onClick={() => printOne(r)}><Printer className="h-4 w-4" /></IconBtn>}
        <IconBtn label="แก้ไข" tone="amber" onClick={() => a.edit(r)}><Pencil className="h-4 w-4" /></IconBtn>
        <IconBtn label="ลบ" tone="red" onClick={() => a.del(r)}><Trash2 className="h-4 w-4" /></IconBtn>
      </div>
    </div>
  );
}

function Group({ icon: Ic, title, sub, c, open, onToggle, children, tone = 'from-rose-500 to-orange-400' }) {
  return (
    <div className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200">
      <button type="button" aria-expanded={open} onClick={onToggle} className="flex w-full flex-wrap items-center gap-3 p-3 text-left transition hover:bg-slate-50">
        <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br ${tone} text-white shadow`}><Ic className="h-5 w-5" /></span>
        <span className="min-w-0 flex-1"><b className="block text-base">{title}</b>{sub && <span className="text-xs text-slate-500">{sub}</span>}</span>
        <Chips c={c} />
        <ChevronDown className={`h-5 w-5 text-slate-400 transition ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && <div className="space-y-1.5 border-t bg-slate-50 p-2.5">{children}</div>}
    </div>
  );
}

// รายงานประจำวัน: เลือกวันที่ → สรุปจำนวน แยกหมู่ บัญชีรายชื่อ พิมพ์/คัดลอกได้
export function DailyReport({ rows, villages, date, setDate, onClose, label = 'คัดกรอง NCD' }) {
  const day = useMemo(() => rows.filter((r) => r.screenDate === date).sort((a, b) => Number(a.villageNo || 0) - Number(b.villageNo || 0) || String(a.name).localeCompare(String(b.name), 'th')), [rows, date]);
  const c = count(day);
  const vil = useMemo(() => { const m = {}; day.forEach((r) => { const k = String(r.villageNo || '-'); (m[k] ||= []).push(r); }); return Object.entries(m).sort((a, b) => Number(a[0]) - Number(b[0])); }, [day]);
  const vname = (no) => (villages || []).find((v) => String(v.no) === String(no))?.name || '';
  const age = { '15-34': 0, '35-59': 0, '60+': 0 }; day.forEach((r) => { if (age[r.ageGroup] != null) age[r.ageGroup] += 1; });
  const authen = { opened: day.filter((r) => r.authen?.status === 'opened').length, requested: day.filter((r) => r.authen?.status === 'requested').length };
  const jh = { done: day.filter((r) => r.jhcis === 'done').length, wait: day.filter((r) => r.jhcis !== 'done').length };
  const text = () => `รายงาน${label} ประจำวันที่ ${fmtDate(date)}\nรวม ${c.total} ราย (ปกติ ${c.normal} · กลุ่มเสี่ยง ${c.risk} · สงสัย/ส่งต่อ ${c.suspect})\n` + vil.map(([no, l]) => `\nหมู่ ${no} ${vname(no)} (${l.length} ราย)\n` + l.map((r, i) => `${i + 1}. ${r.name} ${r.age} ปี ${OVL[r.overall]} ความดัน ${r.bpSys}/${r.bpDia}${r.glucose ? ` น้ำตาล ${r.glucose}` : ''}`).join('\n')).join('\n');
  const [msg, setMsg] = useState('');
  const copy = async () => { try { await navigator.clipboard.writeText(text()); setMsg('คัดลอกรายงานแล้ว'); } catch { setMsg('คัดลอกไม่ได้'); } };
  const print = () => {
    const w = window.open('', '_blank'); if (!w) { setMsg('เบราว์เซอร์บล็อกหน้าต่างพิมพ์ กรุณาอนุญาตป๊อปอัป'); return; }
    const body = vil.map(([no, l]) => `<h3>หมู่ ${esc(no)} ${esc(vname(no))} (${l.length} ราย)</h3><table><tr><th>ที่</th><th>ชื่อ-สกุล</th><th>อายุ</th><th>ความดัน</th><th>น้ำตาล</th><th>BMI</th><th>ผล</th><th>Authen</th><th>JHCIS</th></tr>${l.map((r, i) => `<tr><td>${i + 1}</td><td>${esc(r.name)}</td><td>${esc(r.age)}</td><td>${esc(r.bpSys)}/${esc(r.bpDia)}</td><td>${esc(r.glucose || '-')}</td><td>${esc(r.bmi || '-')}</td><td>${esc(OVL[r.overall])}</td><td>${esc(authenTxt(r))}</td><td>${esc(jhTxt(r))}</td></tr>`).join('')}</table>`).join('');
    w.document.write(`<!doctype html><html lang="th"><head><meta charset="utf-8"><title>รายงานคัดกรองประจำวัน</title><style>body{font-family:'TH Sarabun New','Noto Sans Thai',sans-serif;margin:24px;font-size:15px}h1{font-size:20px;margin:0}h3{margin:16px 0 4px}table{border-collapse:collapse;width:100%}th,td{border:1px solid #555;padding:3px 6px;text-align:left}th{background:#eee}.s{margin:6px 0}</style></head><body><h1>รายงาน${esc(label)} ประจำวัน</h1><div class="s">รพ.สต.บ้านหนองสนม · วันที่ ${esc(fmtDate(date))} · รวม ${c.total} ราย (ปกติ ${c.normal} · กลุ่มเสี่ยง ${c.risk} · สงสัย/ส่งต่อ ${c.suspect})</div><div class="s">อายุ 15–34 ปี ${age['15-34']} · 35–59 ปี ${age['35-59']} · 60 ปีขึ้นไป ${age['60+']} · เปิดสิทธิ์แล้ว ${authen.opened} · นำเข้า JHCIS แล้ว ${jh.done}</div>${body}<script>window.onload=()=>window.print()</script></body></html>`);
    w.document.close();
  };
  return (
    <Modal title="รายงานการคัดกรองประจำวัน" onClose={onClose} footer={<button className="btn btn-outline" onClick={onClose}>ปิด</button>}>
      <div className="space-y-3 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="rep-date" className="font-semibold">วันที่</label>
          <input id="rep-date" type="date" className="input !w-auto" value={date} onChange={(e) => setDate(e.target.value)} />
          <button type="button" className="btn btn-outline !py-1.5 text-xs" onClick={() => setDate(todayStr())}>วันนี้</button>
          <span className="flex-1" />
          <button type="button" disabled={!day.length} className="btn btn-outline !py-1.5 text-xs" onClick={copy}><Copy className="h-4 w-4" /> คัดลอก</button>
          <button type="button" disabled={!day.length} className="btn btn-primary !py-1.5 text-xs" onClick={print}><Printer className="h-4 w-4" /> พิมพ์รายงาน</button>
        </div>
        {!day.length ? <div className="rounded-xl bg-slate-100 p-4 text-center text-slate-500">ไม่มีผลคัดกรองในวันที่ {fmtDate(date)}</div> : (<>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[['รวม', c.total, 'from-sky-600 to-cyan-500'], ['ปกติ', c.normal, 'from-emerald-600 to-teal-500'], ['กลุ่มเสี่ยง', c.risk, 'from-amber-500 to-yellow-500'], ['สงสัย/ส่งต่อ', c.suspect, 'from-rose-600 to-red-500']].map(([l, v, t]) => <div key={l} className={`rounded-2xl bg-gradient-to-br ${t} p-3 text-white shadow`}><div className="text-xs opacity-90">{l}</div><div className="text-2xl font-extrabold tabular-nums">{v}</div></div>)}
          </div>
          <div className="flex flex-wrap gap-1.5 text-xs">
            <span className="rounded-full bg-slate-100 px-2.5 py-1">อายุ 15–34 ปี {age['15-34']}</span><span className="rounded-full bg-slate-100 px-2.5 py-1">35–59 ปี {age['35-59']}</span><span className="rounded-full bg-slate-100 px-2.5 py-1">60 ปีขึ้นไป {age['60+']}</span>
            <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-emerald-800">เปิดสิทธิ์แล้ว {authen.opened}</span><span className="rounded-full bg-sky-50 px-2.5 py-1 text-sky-800">รอเปิดสิทธิ์ {authen.requested}</span>
            <span className="rounded-full bg-violet-50 px-2.5 py-1 text-violet-800">นำเข้า JHCIS แล้ว {jh.done}</span><span className="rounded-full bg-slate-100 px-2.5 py-1">รอนำเข้า {jh.wait}</span>
          </div>
          {vil.map(([no, l]) => (
            <div key={no} className="overflow-hidden rounded-xl ring-1 ring-slate-200">
              <div className="flex items-center justify-between bg-slate-50 px-3 py-2"><b>หมู่ {no} {vname(no)}</b><Chips c={count(l)} /></div>
              <ol className="divide-y text-xs">{l.map((r) => <li key={r.id} className="flex flex-wrap items-center gap-2 px-3 py-1.5"><span className={`h-2.5 w-2.5 rounded-full ${DOT[r.overall]}`} /><b className="text-sm">{r.name}</b><span className="text-slate-500">{r.age} ปี · ดัน {r.bpSys}/{r.bpDia}{r.glucose ? ` · น้ำตาล ${r.glucose}` : ''}</span><span className="flex-1" /><span className="text-slate-500">{authenTxt(r)} · {jhTxt(r)}</span></li>)}</ol>
            </div>
          ))}
        </>)}
        {msg && <div className="text-xs text-slate-600" role="status">{msg}</div>}
      </div>
    </Modal>
  );
}

export default function ScreenList({ list, allRows, villages, onEdit, onDelete, onApprove }) {
  const [mode, setMode] = useState('day'); const [open, setOpen] = useState({}); const [repOpen, setRepOpen] = useState(false); const [repDate, setRepDate] = useState(todayStr()); const [showAll, setShowAll] = useState(false); const [vrOpen, setVrOpen] = useState(false);
  const a = { edit: onEdit, del: onDelete, approve: onApprove };
  const days = useMemo(() => { const m = {}; list.forEach((r) => { (m[r.screenDate || '-'] ||= []).push(r); }); return Object.entries(m).sort((x, y) => String(y[0]).localeCompare(String(x[0]))); }, [list]);
  const vils = useMemo(() => { const m = {}; list.forEach((r) => { (m[String(r.villageNo || '-')] ||= []).push(r); }); return Object.entries(m).sort((x, y) => Number(x[0]) - Number(y[0])); }, [list]);
  const vname = (no) => (villages || []).find((v) => String(v.no) === String(no))?.name || '';
  const tg = (k) => setOpen((o) => ({ ...o, [k]: !o[k] }));
  const first = days[0]?.[0];
  const MODES = [['day', 'รายวัน', CalendarDays], ['village', 'แยกหมู่บ้าน', MapPinned], ['all', 'รายชื่อทั้งหมด', ListOrdered]];
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div role="tablist" aria-label="รูปแบบรายการ" className="inline-flex rounded-2xl bg-slate-100 p-1 shadow-inner">
          {MODES.map(([k, t, Ic]) => <button key={k} role="tab" aria-selected={mode === k} type="button" onClick={() => setMode(k)} className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-bold transition ${mode === k ? 'bg-white text-rose-700 shadow' : 'text-slate-500 hover:text-slate-700'}`}><Ic className="h-4 w-4" /> {t}{k === 'all' ? ` (${list.length})` : ''}</button>)}
        </div>
        <span className="flex-1" />
        <button type="button" onClick={() => setVrOpen(true)} className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-br from-teal-500 to-emerald-600 px-4 py-2.5 text-sm font-bold text-white shadow-md transition hover:-translate-y-0.5 hover:shadow-lg"><MapPinned className="h-5 w-5" /> รายงานผลแยกหมู่บ้าน (ปกติ/เสี่ยง)</button>
        <button type="button" onClick={() => { setRepDate(first && first !== '-' ? first : todayStr()); setRepOpen(true); }} className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-br from-indigo-500 to-blue-600 px-4 py-2.5 text-sm font-bold text-white shadow-md transition hover:-translate-y-0.5 hover:shadow-lg"><ClipboardList className="h-5 w-5" /> รายงานคัดกรองประจำวัน</button>
      </div>

      {mode === 'day' && <div className="space-y-2">{days.map(([d, l], i) => (
        <Group key={d} icon={CalendarDays} title={d === '-' ? 'ไม่ระบุวันที่' : fmtDate(d)} sub={`หมู่ ${[...new Set(l.map((r) => r.villageNo || '-'))].sort((x, y) => Number(x) - Number(y)).join(', ')}`} c={count(l)} open={open[`d${d}`] ?? false} onToggle={() => tg(`d${d}`)} tone={i === 0 ? 'from-rose-500 to-orange-400' : 'from-sky-500 to-indigo-500'}>
          {l.map((r) => <Person key={r.id} r={r} a={a} />)}
        </Group>
      ))}<p className="text-center text-xs text-slate-500">กดที่แถบวันที่เพื่อขยาย/ย่อรายชื่อ</p></div>}

      {mode === 'village' && <div className="space-y-2">{vils.map(([no, l]) => (
        <Group key={no} icon={MapPinned} title={`หมู่ ${no}`} sub={vname(no)} c={count(l)} open={open[`v${no}`] ?? false} onToggle={() => tg(`v${no}`)} tone="from-teal-500 to-emerald-500">
          {l.map((r) => <Person key={r.id} r={r} a={a} />)}
        </Group>
      ))}</div>}

      {mode === 'all' && (!showAll ? (
        <div className="rounded-2xl bg-white p-6 text-center shadow-sm ring-1 ring-slate-200">
          <p className="mb-3 text-sm text-slate-600">รายชื่อทั้งหมด {list.length} ราย (ตามตัวกรองด้านบน) · ซ่อนไว้เพื่อไม่ให้รกตา</p>
          <button type="button" onClick={() => setShowAll(true)} className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-br from-violet-500 to-purple-600 px-5 py-2.5 text-sm font-bold text-white shadow-md transition hover:-translate-y-0.5"><ListOrdered className="h-5 w-5" /> แสดงรายชื่อทั้งหมด</button>
        </div>
      ) : (
        <div className="space-y-1.5">
          <div className="flex justify-end"><button type="button" onClick={() => setShowAll(false)} className="btn btn-outline !py-1 text-xs">ซ่อนรายชื่อ</button></div>
          {list.map((r) => <Person key={r.id} r={r} a={a} />)}
        </div>
      ))}
      {vrOpen && <VillageReport rows={allRows || list} villages={villages} onClose={() => setVrOpen(false)} />}
      {repOpen && <DailyReport rows={allRows || list} villages={villages} date={repDate} setDate={setRepDate} onClose={() => setRepOpen(false)} />}
    </div>
  );
}
