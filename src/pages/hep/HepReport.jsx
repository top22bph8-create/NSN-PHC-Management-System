// รายงานคัดกรองไวรัสตับอักเสบ บี (HBsAg) และ ซี (Anti-HCV) — เกิดก่อน พ.ศ. 2535 ครั้งเดียวตลอดชีวิต · พิมพ์/บันทึก PDF A4 แนวตั้ง + Excel
// รวม: สรุปรายหมู่บ้าน · ผลการตรวจ (ปกติ/ผิดปกติ) · ผลนำเข้า JHCIS · ผลเปิดสิทธิ์ Authen · รายชื่อผู้รับบริการ · ผู้ผลผิดปกติ (ต้องติดตาม) · คงเหลือยังไม่ตรวจ
import { useEffect, useMemo, useState } from 'react';
import { FileSpreadsheet, FileText, Loader2, Printer, Search, TriangleAlert } from 'lucide-react';
import { fmtDate, todayStr } from '../../lib/thai';
import { Modal } from '../../components/ui';
import { hepTargetStatus } from '../../lib/ncdPublic';
import { exportXlsx } from '../../lib/exportFile';
import { ORG_CSS, fyBEOf, orgBand } from '../../lib/formHeader';

export const HEP_RATE = 50; // บาท/รายการ (HBsAg 50 · HCV-Ab 50)
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const resTxt = (x) => (x === 'pos' ? 'ผิดปกติ (1.0)' : x === 'neg' ? 'ปกติ (0.0)' : '-');
const authenTxt = (r) => (r.authen?.status === 'opened' ? 'เปิดสิทธิ์แล้ว' : r.authen?.status === 'requested' ? 'รอเปิดสิทธิ์' : r.authen?.status === 'cancelled' ? 'ยกเลิก' : 'ไม่ได้ขอ');
const jhTxt = (r) => (r.jhcis === 'done' ? 'นำเข้าแล้ว' : r.jhcis === 'queued' ? 'อยู่ในคิว' : r.jhcis === 'error' ? 'ผิดพลาด' : 'รอนำเข้า');
export const ageOf = (b) => { const x = String(b || '').split('-').map(Number); if (!x[0]) return ''; const n = new Date(); let a = n.getFullYear() - x[0]; if (n.getMonth() + 1 < x[1] || (n.getMonth() + 1 === x[1] && n.getDate() < x[2])) a -= 1; return a; };
const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
const CSS = `${ORG_CSS}@page{size:A4 portrait;margin:12mm}*{box-sizing:border-box}body{font-family:'TH Sarabun New','Sarabun','Noto Sans Thai',sans-serif;margin:0;font-size:12pt;color:#000}h1{font-size:16pt;margin:4px 0 0;text-align:center}.sub{text-align:center;font-size:11pt;margin-bottom:6px}h2{font-size:13pt;margin:10px 0 3px}h3{font-size:12pt;margin:8px 0 2px}h3 span{font-weight:normal;font-size:10.5pt}table{border-collapse:collapse;width:100%;font-size:11pt;margin-bottom:4px}th,td{border:1px solid #000;padding:2px 4px;text-align:center}td.l{text-align:left}th{background:#e5e7eb}.red{color:#b91c1c;font-weight:bold}.sig{margin-top:22px;display:flex;justify-content:flex-end}.sig div{width:240px;text-align:center;line-height:1.7}tr{page-break-inside:avoid}`;
const openDoc = (title, body) => { const w = window.open('', '_blank'); if (!w) return false; w.document.write(`<!doctype html><html lang="th"><head><meta charset="utf-8"><title>${esc(title)}</title><style>${CSS}</style></head><body>${body}</body></html>`); w.document.close(); setTimeout(() => { try { w.focus(); w.print(); } catch { /* ผู้ใช้สั่งพิมพ์เอง */ } }, 500); return true; };
const sigBlock = '<div class="sig"><div>ลงชื่อ ................................................<br>(................................................)<br>เจ้าพนักงาน/ผู้รายงาน</div></div>';

// โหลดรายชื่อเป้าหมายทุกหมู่ (ใช้คำนวณคงเหลือ)
function useTargets() {
  const [tg, setTg] = useState(null); const [err, setErr] = useState('');
  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const head = await hepTargetStatus({}); const nos = Object.keys(head?.villages || {}).sort((a, b) => Number(a) - Number(b)); const out = {};
        await Promise.all(nos.map(async (v) => { const r = await hepTargetStatus({ v }); out[v] = r?.people || []; }));
        if (live) setTg({ nos, people: out, villages: head?.villages || {}, asOf: head?.asOf || '' });
      } catch (e) { if (live) { setTg({ nos: [], people: {}, villages: {}, asOf: '' }); setErr(e.message || 'โหลดรายชื่อเป้าหมายไม่สำเร็จ'); } }
    })();
    return () => { live = false; };
  }, []);
  return { tg, err };
}

export default function HepReport({ rows, villages, onClose, initDay = false }) {
  const [from, setFrom] = useState(initDay ? todayStr() : ''); const [to, setTo] = useState(initDay ? todayStr() : ''); const [msg, setMsg] = useState(''); const [view, setView] = useState('served');
  const { tg, err: tgErr } = useTargets();
  const vname = (no) => (villages || []).find((v) => String(v.no) === String(no))?.name || '';
  const data = useMemo(() => rows.filter((r) => (!from || r.screenDate >= from) && (!to || r.screenDate <= to)), [rows, from, to]);
  const byVil = useMemo(() => { const m = {}; data.forEach((r) => { (m[String(r.villageNo || '-')] ||= []).push(r); }); Object.values(m).forEach((l) => l.sort((a, b) => String(a.name).localeCompare(String(b.name), 'th'))); return m; }, [data]);
  const allNos = useMemo(() => [...new Set([...(tg?.nos || []), ...Object.keys(byVil)])].sort((a, b) => (a === '-') - (b === '-') || Number(a) - Number(b)), [tg, byVil]);
  const cnt = (fn, l = data) => l.filter(fn).length;
  const B = { n: cnt((r) => r.hbsag === 'neg' || r.hbsag === 'pos'), neg: cnt((r) => r.hbsag === 'neg'), pos: cnt((r) => r.hbsag === 'pos') };
  const C = { n: cnt((r) => r.hcv === 'neg' || r.hcv === 'pos'), neg: cnt((r) => r.hcv === 'neg'), pos: cnt((r) => r.hcv === 'pos') };
  const persons = new Set(data.map((r) => r.cid || r.id)).size; const fee = (B.n + C.n) * HEP_RATE;
  const abn = data.filter((r) => r.hbsag === 'pos' || r.hcv === 'pos');
  const tCount = (no) => tg?.villages?.[no] || { total: 0, bJh: 0, bApp: 0, cJh: 0, cApp: 0, both: 0 };
  const sumT = allNos.reduce((a, no) => { const c = tCount(no); return { total: a.total + c.total, b: a.b + c.bJh + c.bApp, c: a.c + c.cJh + c.cApp, both: a.both + c.both }; }, { total: 0, b: 0, c: 0, both: 0 });
  const remainOf = (no) => (tg?.people?.[no] || []).filter((p) => !(p.b && p.c));
  const jh = { done: cnt((r) => r.jhcis === 'done'), queued: cnt((r) => r.jhcis === 'queued'), error: cnt((r) => r.jhcis === 'error') }; jh.wait = data.length - jh.done - jh.queued - jh.error;
  const au = { opened: cnt((r) => r.authen?.status === 'opened'), requested: cnt((r) => r.authen?.status === 'requested'), cancelled: cnt((r) => r.authen?.status === 'cancelled') }; au.none = data.length - au.opened - au.requested - au.cancelled;
  const rng = `${from ? fmtDate(from) : 'เริ่มต้น'} – ${to ? fmtDate(to) : 'ปัจจุบัน'}`; const fy = fyBEOf(to || from || todayStr()) || '2570';
  const resCell = (x) => (x === 'pos' ? '<td class="red">ผิดปกติ</td>' : x === 'neg' ? '<td>ปกติ</td>' : '<td>-</td>');
  const servedTable = (l) => `<table><tr><th style="width:24px">ที่</th><th>ชื่อ-สกุล</th><th style="width:34px">อายุ</th><th style="width:54px">บ้านเลขที่</th><th style="width:66px">วันที่ตรวจ</th><th style="width:52px">HBsAg (บี)</th><th style="width:52px">Anti-HCV (ซี)</th><th style="width:70px">Authen</th><th style="width:60px">JHCIS</th></tr>${l.map((r, i) => `<tr><td>${i + 1}</td><td class="l">${esc(r.name)}</td><td>${esc(r.age ?? ageOf(r.birthDate))}</td><td>${esc(r.houseNo || '')}</td><td>${esc(fmtDate(r.screenDate))}</td>${resCell(r.hbsag)}${resCell(r.hcv)}<td>${esc(authenTxt(r))}</td><td>${esc(jhTxt(r))}</td></tr>`).join('')}</table>`;

  const printSummary = () => {
    const sum = `<table><tr><th rowspan="2">หมู่บ้าน</th><th rowspan="2">เป้าหมาย (คน)</th><th colspan="2">ตรวจ HBsAg (บี) แล้ว</th><th colspan="2">ตรวจ Anti-HCV (ซี) แล้ว</th><th colspan="2">ตรวจครบทั้ง บี และ ซี</th><th rowspan="2">ให้บริการในช่วงนี้ (ราย)</th></tr><tr><th>คน</th><th>ร้อยละ</th><th>คน</th><th>ร้อยละ</th><th>คน</th><th>ร้อยละ</th></tr>${allNos.map((no) => { const c = tCount(no); const b = c.bJh + c.bApp; const cc = c.cJh + c.cApp; return `<tr><td class="l">หมู่ ${esc(no)} ${esc(vname(no))}</td><td>${c.total}</td><td>${b}</td><td>${pct(b, c.total)}</td><td>${cc}</td><td>${pct(cc, c.total)}</td><td>${c.both}</td><td>${pct(c.both, c.total)}</td><td>${(byVil[no] || []).length}</td></tr>`; }).join('')}<tr><th>รวม</th><th>${sumT.total}</th><th>${sumT.b}</th><th>${pct(sumT.b, sumT.total)}</th><th>${sumT.c}</th><th>${pct(sumT.c, sumT.total)}</th><th>${sumT.both}</th><th>${pct(sumT.both, sumT.total)}</th><th>${data.length}</th></tr></table>`;
    const res = `<table><tr><th rowspan="2">รายการตรวจ (ช่วง ${esc(rng)})</th><th rowspan="2">ตรวจ (ราย)</th><th>ปกติ</th><th>ผิดปกติ</th><th rowspan="2">ค่าบริการ (${HEP_RATE} บาท/รายการ)</th></tr><tr><th>(ผล 0.0)</th><th>(ผล 1.0)</th></tr><tr><td class="l">HBsAg — ไวรัสตับอักเสบ บี</td><td>${B.n}</td><td>${B.neg}</td><td class="${B.pos ? 'red' : ''}">${B.pos}</td><td>${(B.n * HEP_RATE).toLocaleString('th-TH')}</td></tr><tr><td class="l">Anti-HCV — ไวรัสตับอักเสบ ซี</td><td>${C.n}</td><td>${C.neg}</td><td class="${C.pos ? 'red' : ''}">${C.pos}</td><td>${(C.n * HEP_RATE).toLocaleString('th-TH')}</td></tr><tr><th>รวม</th><th>${B.n + C.n}</th><th>${B.neg + C.neg}</th><th>${B.pos + C.pos}</th><th>${fee.toLocaleString('th-TH')}</th></tr></table>`;
    const imp = `<table><tr><th colspan="4">ผลการนำเข้า JHCIS (ผู้รับบริการ ${data.length} ราย)</th><th colspan="4">ผลการเปิดสิทธิ์ Authen</th></tr><tr><td>นำเข้าแล้ว</td><td>อยู่ในคิว</td><td>รอนำเข้า</td><td>ผิดพลาด</td><td>เปิดสิทธิ์แล้ว</td><td>รอเปิด</td><td>ไม่ได้ขอ</td><td>ยกเลิก</td></tr><tr><th>${jh.done}</th><th>${jh.queued}</th><th>${jh.wait}</th><th>${jh.error}</th><th>${au.opened}</th><th>${au.requested}</th><th>${au.none}</th><th>${au.cancelled}</th></tr></table>`;
    const served = allNos.filter((no) => (byVil[no] || []).length).map((no) => `<h3>หมู่ ${esc(no)} ${esc(vname(no))} <span>(${byVil[no].length} ราย)</span></h3>${servedTable(byVil[no])}`).join('') || '<p>ไม่มีผู้รับบริการในช่วงนี้</p>';
    const abnH = abn.length ? servedTable([...abn].sort((a, b) => String(a.villageNo).localeCompare(String(b.villageNo), 'th', { numeric: true }) || String(a.name).localeCompare(String(b.name), 'th'))) : '<p>ไม่มีผู้ที่ผลผิดปกติในช่วงนี้</p>';
    const rem = allNos.filter((no) => remainOf(no).length).map((no) => { const l = remainOf(no); return `<h3>หมู่ ${esc(no)} ${esc(vname(no))} <span>(คงเหลือ ${l.length} คน)</span></h3><table><tr><th style="width:24px">ที่</th><th>ชื่อ-สกุล</th><th style="width:34px">อายุ</th><th style="width:54px">บ้านเลขที่</th><th style="width:100px">เลขบัตร (ปิดบัง)</th><th style="width:70px">HBsAg (บี)</th><th style="width:70px">Anti-HCV (ซี)</th></tr>${l.map((p, i) => `<tr><td>${i + 1}</td><td class="l">${esc(p.name)}</td><td>${esc(ageOf(p.birth))}</td><td>${esc(p.hno || '')}</td><td>${esc(p.mask || '-')}</td><td>${p.b ? 'ตรวจแล้ว' : 'ยังไม่ตรวจ'}</td><td>${p.c ? 'ตรวจแล้ว' : 'ยังไม่ตรวจ'}</td></tr>`).join('')}</table>`; }).join('') || '<p>ตรวจครบทุกคนแล้ว</p>';
    if (!openDoc('รายงานคัดกรองไวรัสตับอักเสบ บี และ ซี', `${orgBand(fy)}<h1>รายงานผลการดำเนินงานคัดกรองไวรัสตับอักเสบ บี (HBsAg) และ ซี (Anti-HCV)</h1><div class="sub">ผู้เกิดก่อน พ.ศ. 2535 (ครั้งเดียวตลอดชีวิต) · ปีงบประมาณ ${esc(fy)} · ช่วงรายงาน ${esc(rng)} · พิมพ์เมื่อ ${esc(fmtDate(todayStr()))}</div><h2>1. สรุปความครอบคลุมรายหมู่บ้าน (ทั้งหมดถึงปัจจุบัน)</h2>${sum}<h2>2. ผลการตรวจในช่วงรายงาน</h2>${res}<h2>3. ผลนำเข้า JHCIS และเปิดสิทธิ์ Authen</h2>${imp}<h2>4. ผู้ที่ผลผิดปกติ (ต้องส่งตรวจยืนยัน/ติดตามต่อ)</h2>${abnH}<h2>5. รายชื่อผู้รับบริการ</h2>${served}<h2>6. คงเหลือยังไม่ตรวจครบ</h2>${rem}${sigBlock}`)) setMsg('เบราว์เซอร์บล็อกหน้าต่างพิมพ์ กรุณาอนุญาตป๊อปอัป');
  };
  // รายงานผู้รับบริการ (เฉพาะรายชื่อ) — ประจำวัน/ทั้งหมด
  const printServed = (daily) => {
    const f = daily ? todayStr() : ''; const l = rows.filter((r) => !f || r.screenDate === f); const m = {}; l.forEach((r) => { (m[String(r.villageNo || '-')] ||= []).push(r); });
    const nos = Object.keys(m).sort((a, b) => (a === '-') - (b === '-') || Number(a) - Number(b));
    const title = daily ? `รายงานผู้รับบริการคัดกรองไวรัสตับอักเสบ บี/ซี ประจำวันที่ ${fmtDate(todayStr())}` : 'รายงานผู้รับบริการคัดกรองไวรัสตับอักเสบ บี/ซี ทั้งหมด';
    const body = nos.map((no) => `<h3>หมู่ ${esc(no)} ${esc(vname(no))} <span>(${m[no].length} ราย)</span></h3>${servedTable(m[no].sort((a, b) => String(a.screenDate).localeCompare(String(b.screenDate)) || String(a.name).localeCompare(String(b.name), 'th')))}`).join('');
    if (!nos.length) { setMsg('ไม่มีผู้รับบริการในช่วงนี้'); return; }
    if (!openDoc(title, `${orgBand(fy)}<h1>${esc(title)}</h1><div class="sub">รวม ${l.length} ราย · HBsAg ${cnt((r) => r.hbsag === 'neg' || r.hbsag === 'pos', l)} · Anti-HCV ${cnt((r) => r.hcv === 'neg' || r.hcv === 'pos', l)} · ผิดปกติ ${cnt((r) => r.hbsag === 'pos' || r.hcv === 'pos', l)} ราย</div>${body}${sigBlock}`)) setMsg('เบราว์เซอร์บล็อกหน้าต่างพิมพ์ กรุณาอนุญาตป๊อปอัป');
  };
  const exportExcel = async () => {
    setMsg('กำลังสร้างไฟล์ Excel…');
    try {
      const pidOf = new Map(); Object.values(tg?.people || {}).forEach((l) => l.forEach((p) => { if (p.cid) pidOf.set(String(p.cid), String(p.id)); }));
      const sorted = [...data].sort((a, b) => Number(a.villageNo || 999) - Number(b.villageNo || 999) || String(a.name).localeCompare(String(b.name), 'th'));
      const XLSX = await import('xlsx'); const wb = XLSX.utils.book_new();
      const add = (name, rs) => { const ws = XLSX.utils.json_to_sheet(rs.length ? rs : [{ ข้อมูล: 'ไม่มีรายการ' }]); ws['!cols'] = Object.keys(rs[0] || { x: 1 }).map((k) => ({ wch: k === 'ชื่อ-สกุล' ? 26 : k.startsWith('เลขบัตร') ? 18 : 14 })); XLSX.utils.book_append_sheet(wb, ws, name.slice(0, 31)); };
      const mk = (r, i) => { const pid = pidOf.get(String(r.cid)) || ''; return { ที่: i + 1, หมู่: r.villageNo || '', ชื่อบ้าน: vname(r.villageNo), 'ชื่อ-สกุล': r.name, 'เลขบัตรประชาชน 13 หลัก': String(r.cid || ''), บ้านเลขที่: r.houseNo || '', PID: pid, อายุ: r.age ?? ageOf(r.birthDate), วันที่ตรวจ: r.screenDate, 'HBsAg (SE1100)': resTxt(r.hbsag), 'Anti-HCV (SE1400)': resTxt(r.hcv), เบอร์โทร: r.phone || '', Authen: authenTxt(r), JHCIS: jhTxt(r), 'visitno JHCIS': r.jhcisVisitno || '' }; };
      add('สรุปรายหมู่บ้าน', allNos.map((no) => { const c = tCount(no); const b = c.bJh + c.bApp; const cc = c.cJh + c.cApp; return { หมู่: no, ชื่อบ้าน: vname(no), 'เป้าหมาย (คน)': c.total, 'ตรวจ HBsAg แล้ว': b, 'ร้อยละ HBsAg': pct(b, c.total), 'ตรวจ Anti-HCV แล้ว': cc, 'ร้อยละ Anti-HCV': pct(cc, c.total), 'ตรวจครบทั้งคู่': c.both, 'ให้บริการในช่วงนี้ (ราย)': (byVil[no] || []).length }; }));
      add('ผู้รับบริการ', sorted.map(mk)); add('ผลผิดปกติ', sorted.filter((r) => r.hbsag === 'pos' || r.hcv === 'pos').map(mk));
      add('คงเหลือยังไม่ตรวจครบ', allNos.flatMap((no) => remainOf(no).map((p) => ({ หมู่: no, ชื่อบ้าน: vname(no), 'ชื่อ-สกุล': p.name, 'เลขบัตรประชาชน 13 หลัก': String(p.cid || ''), บ้านเลขที่: p.hno || '', PID: p.id, อายุ: ageOf(p.birth), 'HBsAg (บี)': p.b ? 'ตรวจแล้ว' : 'ยังไม่ตรวจ', 'Anti-HCV (ซี)': p.c ? 'ตรวจแล้ว' : 'ยังไม่ตรวจ', เบอร์โทร: p.phone || '' }))));
      XLSX.writeFile(wb, `ไวรัสตับอักเสบบีซี_${from || 'เริ่มต้น'}_${to || todayStr()}.xlsx`); setMsg('บันทึกไฟล์ Excel แล้ว');
    } catch (e) { setMsg(e.message || 'สร้างไฟล์ไม่สำเร็จ'); }
  };
  const B1 = 'inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold shadow-sm ring-1';
  const list = view === 'served' ? data : view === 'abn' ? abn : [];
  return (
    <Modal wide title="📊 รายงานคัดกรองไวรัสตับอักเสบ บี / ซี" onClose={onClose} footer={<button className="btn btn-outline" onClick={onClose}>ปิด</button>}>
      <div className="space-y-3 text-sm">
        <div className="flex flex-wrap items-end gap-2">
          <label className="block"><span className="mb-0.5 block text-xs text-slate-500">ตั้งแต่วันที่</span><input type="date" className="input" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
          <label className="block"><span className="mb-0.5 block text-xs text-slate-500">ถึงวันที่</span><input type="date" className="input" value={to} onChange={(e) => setTo(e.target.value)} /></label>
          <button className={`${B1} bg-white text-slate-700 ring-slate-200`} onClick={() => { setFrom(todayStr()); setTo(todayStr()); }}>วันนี้</button>
          <button className={`${B1} bg-white text-slate-700 ring-slate-200`} onClick={() => { setFrom(''); setTo(''); }}>ทั้งหมด</button>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className={`${B1} bg-rose-600 text-white ring-rose-700`} onClick={printSummary}><FileText className="h-4 w-4" /> PDF รายงานสรุป (A4 แนวตั้ง)</button>
          <button className={`${B1} bg-white text-rose-700 ring-rose-200`} onClick={() => printServed(true)}><Printer className="h-4 w-4" /> ผู้รับบริการวันนี้</button>
          <button className={`${B1} bg-white text-rose-700 ring-rose-200`} onClick={() => printServed(false)}><Printer className="h-4 w-4" /> ผู้รับบริการทั้งหมด</button>
          <button className={`${B1} bg-emerald-600 text-white ring-emerald-700`} onClick={exportExcel}><FileSpreadsheet className="h-4 w-4" /> ส่งออก Excel</button>
        </div>
        {msg && <div role="status" className="rounded-lg bg-sky-50 p-2 text-xs text-sky-800">{msg}</div>}
        {tgErr && <div role="alert" className="rounded-lg bg-red-50 p-2 text-xs text-red-700">{tgErr}</div>}
        {!tg ? <div className="flex items-center gap-2 text-slate-500"><Loader2 className="h-4 w-4 animate-spin" /> กำลังโหลดรายชื่อเป้าหมาย…</div> : (<>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[['🎯 เป้าหมาย', sumT.total, 'bg-slate-50 text-slate-800'], ['🧪 ตรวจ บี แล้ว', `${sumT.b} (${pct(sumT.b, sumT.total)}%)`, 'bg-sky-50 text-sky-800'], ['🧪 ตรวจ ซี แล้ว', `${sumT.c} (${pct(sumT.c, sumT.total)}%)`, 'bg-violet-50 text-violet-800'], ['✅ ครบทั้งคู่', `${sumT.both} (${pct(sumT.both, sumT.total)}%)`, 'bg-emerald-50 text-emerald-800']].map(([t, n, c]) => <div key={t} className={`rounded-xl p-3 ring-1 ring-black/5 ${c}`}><div className="text-xs font-semibold opacity-80">{t}</div><div className="text-xl font-extrabold">{n}</div></div>)}
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[['ในช่วงนี้ (ราย)', data.length, `${persons} คน`], ['HBsAg ปกติ/ผิดปกติ', `${B.neg} / ${B.pos}`, `ตรวจ ${B.n}`], ['Anti-HCV ปกติ/ผิดปกติ', `${C.neg} / ${C.pos}`, `ตรวจ ${C.n}`], ['ค่าบริการประมาณ', `${fee.toLocaleString('th-TH')} บ.`, `${HEP_RATE} บ./รายการ`]].map(([t, n, s]) => <div key={t} className="rounded-xl bg-white p-3 ring-1 ring-slate-200"><div className="text-xs text-slate-500">{t}</div><div className="text-lg font-bold">{n}</div><div className="text-xs text-slate-400">{s}</div></div>)}
          </div>
          <div className="flex flex-wrap gap-1.5 text-xs">
            <span className="rounded-full bg-violet-100 px-2.5 py-1 text-violet-800">JHCIS นำเข้าแล้ว {jh.done} · คิว {jh.queued} · รอ {jh.wait} · ผิดพลาด {jh.error}</span>
            <span className="rounded-full bg-sky-100 px-2.5 py-1 text-sky-800">Authen เปิดแล้ว {au.opened} · รอ {au.requested} · ไม่ได้ขอ {au.none}</span>
            {abn.length > 0 && <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-1 font-bold text-red-700"><TriangleAlert className="h-3.5 w-3.5" /> ผลผิดปกติ {abn.length} ราย</span>}
          </div>
          <div role="tablist" className="inline-flex rounded-xl bg-slate-100 p-1">
            {[['served', `ผู้รับบริการ (${data.length})`], ['abn', `ผลผิดปกติ (${abn.length})`], ['remain', `คงเหลือยังไม่ตรวจครบ (${allNos.reduce((a, no) => a + remainOf(no).length, 0)})`]].map(([k, t]) => <button key={k} role="tab" aria-selected={view === k} onClick={() => setView(k)} className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${view === k ? 'bg-white text-rose-700 shadow' : 'text-slate-600'}`}>{t}</button>)}
          </div>
          {view !== 'remain' ? (!list.length ? <div className="rounded-xl bg-slate-100 p-4 text-center text-slate-500">ไม่มีรายการ</div> : (
            <div className="max-h-[40vh] overflow-auto rounded-xl border"><table className="w-full text-xs"><thead className="sticky top-0 bg-slate-50 text-left text-slate-500"><tr><th className="px-2 py-1.5">ชื่อ-สกุล</th><th>หมู่</th><th>วันที่</th><th>HBsAg</th><th>Anti-HCV</th><th>Authen</th><th>JHCIS</th></tr></thead>
              <tbody>{list.slice(0, 300).map((r) => <tr key={r.id} className="border-t"><td className="px-2 py-1">{r.name}</td><td>{r.villageNo}</td><td>{fmtDate(r.screenDate)}</td><td className={r.hbsag === 'pos' ? 'font-bold text-red-700' : ''}>{resTxt(r.hbsag)}</td><td className={r.hcv === 'pos' ? 'font-bold text-red-700' : ''}>{resTxt(r.hcv)}</td><td>{authenTxt(r)}</td><td>{jhTxt(r)}</td></tr>)}</tbody></table></div>)) : (
            <div className="max-h-[40vh] space-y-2 overflow-auto">{allNos.filter((no) => remainOf(no).length).map((no) => <details key={no} className="rounded-xl border p-2"><summary className="cursor-pointer font-semibold">หมู่ {no} {vname(no)} — คงเหลือ {remainOf(no).length} คน</summary><ul className="mt-1 columns-1 text-xs sm:columns-2">{remainOf(no).map((p) => <li key={p.id}>{p.name} <span className="text-slate-400">({p.b ? 'บี✓' : 'บี✗'} {p.c ? 'ซี✓' : 'ซี✗'})</span></li>)}</ul></details>)}</div>)}
        </>)}
      </div>
    </Modal>
  );
}

// รายชื่อรายหมู่บ้าน: ตรวจครบแล้ว / ยังไม่ครบ (ค้นหา · Excel · พิมพ์)
export function HepVillageList({ no, name, initTab = 'rem', onClose }) {
  const [tab, setTab] = useState(initTab); const [q, setQ] = useState(''); const [p, setP] = useState(null); const [err, setErr] = useState('');
  useEffect(() => { hepTargetStatus({ v: no }).then((r) => setP(r?.people || [])).catch((e) => { setErr(e.message || 'โหลดไม่สำเร็จ'); setP([]); }); }, [no]);
  const done = (p || []).filter((x) => x.b && x.c); const rem = (p || []).filter((x) => !(x.b && x.c));
  const base = tab === 'done' ? done : rem; const t = q.trim();
  const shown = !t ? base : base.filter((x) => String(x.name).includes(t) || String(x.hno || '').includes(t) || (t.replace(/\D/g, '').length >= 4 && String(x.cid || '').includes(t.replace(/\D/g, ''))));
  const st = (x) => (x ? 'ตรวจแล้ว' : 'ยังไม่ตรวจ');
  const xl = () => exportXlsx((p || []).map((x, i) => ({ ลำดับ: i + 1, 'ชื่อ-สกุล': x.name, อายุ: ageOf(x.birth), บ้านเลขที่: x.hno, 'เลขบัตรประชาชน 13 หลัก': x.cid, PID: x.id, 'HBsAg (บี)': st(x.b), 'Anti-HCV (ซี)': st(x.c), เบอร์โทร: x.phone || '' })), `หมู่${no}`, `ไวรัสตับอักเสบ_หมู่${no}_${name || ''}`);
  const pr = () => { const body = `${orgBand(fyBEOf(todayStr()))}<h1>รายชื่อ${tab === 'done' ? 'ตรวจครบแล้ว' : 'ยังตรวจไม่ครบ'} — คัดกรองไวรัสตับอักเสบ บี/ซี</h1><div class="sub">หมู่ที่ ${esc(no)} ${esc(name)} · ${base.length} คน · พิมพ์เมื่อ ${esc(fmtDate(todayStr()))}</div><table><tr><th style="width:24px">ที่</th><th>ชื่อ-สกุล</th><th style="width:34px">อายุ</th><th style="width:54px">บ้านเลขที่</th><th style="width:70px">HBsAg (บี)</th><th style="width:70px">Anti-HCV (ซี)</th><th style="width:90px">หมายเหตุ</th></tr>${base.map((x, i) => `<tr><td>${i + 1}</td><td class="l">${esc(x.name)}</td><td>${esc(ageOf(x.birth))}</td><td>${esc(x.hno || '')}</td><td>${st(x.b)}</td><td>${st(x.c)}</td><td></td></tr>`).join('')}</table>`; openDoc('รายชื่อไวรัสตับอักเสบ', body); };
  return (
    <Modal wide title={`🏡 หมู่ ${no} ${name || ''} — คัดกรองไวรัสตับอักเสบ บี/ซี`} onClose={onClose} footer={<button className="btn btn-outline" onClick={onClose}>ปิด</button>}>
      <div className="space-y-3 text-sm">
        {err && <div role="alert" className="rounded-lg bg-red-50 p-2 text-xs text-red-700">{err}</div>}
        <div className="flex flex-wrap items-center gap-2">
          <div role="tablist" className="inline-flex rounded-xl bg-slate-100 p-1">{[['done', `✅ ตรวจครบ (${done.length})`], ['rem', `⏳ ยังไม่ครบ (${rem.length})`]].map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${tab === k ? 'bg-white text-rose-700 shadow' : 'text-slate-600'}`}>{l}</button>)}</div>
          <div className="relative min-w-40 flex-1"><Search className="absolute left-2 top-2.5 h-4 w-4 text-slate-400" /><input className="input w-full pl-8" placeholder="ค้นหาชื่อ / บ้านเลขที่" value={q} onChange={(e) => setQ(e.target.value)} /></div>
          <button className="btn btn-outline !py-1.5 text-xs" onClick={xl} disabled={!p?.length}><FileSpreadsheet className="h-4 w-4" /> Excel</button>
          <button className="btn btn-outline !py-1.5 text-xs" onClick={pr} disabled={!base.length}><Printer className="h-4 w-4" /> พิมพ์/PDF</button>
        </div>
        {!p ? <div className="flex items-center gap-2 text-slate-500"><Loader2 className="h-4 w-4 animate-spin" /> กำลังโหลด…</div> : !shown.length ? <div className="rounded-xl bg-slate-100 p-4 text-center text-slate-500">ไม่มีรายชื่อ</div> : (
          <div className="max-h-[55vh] overflow-auto rounded-xl border"><table className="w-full text-xs"><thead className="sticky top-0 bg-slate-50 text-left text-slate-500"><tr><th className="px-2 py-1.5">ชื่อ-สกุล</th><th>อายุ</th><th>บ้านเลขที่</th><th>HBsAg (บี)</th><th>Anti-HCV (ซี)</th></tr></thead>
            <tbody>{shown.slice(0, 400).map((x) => <tr key={x.id} className="border-t"><td className="px-2 py-1">{x.name}</td><td>{ageOf(x.birth)}</td><td>{x.hno}</td><td className={x.b ? 'text-emerald-700' : 'text-rose-600'}>{st(x.b)}</td><td className={x.c ? 'text-emerald-700' : 'text-rose-600'}>{st(x.c)}</td></tr>)}</tbody></table></div>)}
      </div>
    </Modal>
  );
}
