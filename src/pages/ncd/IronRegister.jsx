// ทะเบียนรับยาเสริมธาตุเหล็ก (โครงการหญิงไทยแก้มแดง) — พิมพ์ A4 แนวตั้ง ให้ผู้รับยาลงชื่อเมื่อรับยา แยกรายหมู่บ้าน
import { useEffect, useMemo, useState } from 'react';
import { Loader2, Printer } from 'lucide-react';
import { Modal } from '../../components/ui';
import { fmtDate, todayStr } from '../../lib/thai';
import { ironTargetStatus } from '../../lib/ncdPublic';
import { ORG_CSS, fyBEOf, orgBand } from '../../lib/formHeader';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ageOf = (b) => { const x = String(b || '').split('-').map(Number); if (!x[0]) return ''; const n = new Date(); let a = n.getFullYear() - x[0]; if (n.getMonth() + 1 < x[1] || (n.getMonth() + 1 === x[1] && n.getDate() < x[2])) a -= 1; return a; };
const TABLETS = 52;

export default function IronRegister({ villages, onClose }) {
  const [tg, setTg] = useState(null); const [err, setErr] = useState('');
  const [fRows, setFRows] = useState(14); const [fPages, setFPages] = useState(2);
  const [sel, setSel] = useState([]); const [who, setWho] = useState('remain'); const [blank, setBlank] = useState(5); const [date, setDate] = useState(''); const [mask, setMask] = useState(true);
  const vname = (no) => (villages || []).find((v) => String(v.no) === String(no))?.name || '';
  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const head = await ironTargetStatus({}); const nos = Object.keys(head?.villages || {}).sort((a, b) => Number(a) - Number(b)); const out = {};
        await Promise.all(nos.map(async (v) => { const r = await ironTargetStatus({ v }); out[v] = r?.people || []; }));
        if (live) { setTg({ nos, people: out }); setSel(nos); }
      } catch (e) { if (live) { setTg({ nos: [], people: {} }); setErr(e.message || 'โหลดรายชื่อไม่สำเร็จ'); } }
    })();
    return () => { live = false; };
  }, []);
  const listOf = (no) => (tg?.people?.[no] || []).filter((p) => (who === 'remain' ? !p.status : true)).sort((a, b) => String(a.hno || '').localeCompare(String(b.hno || ''), 'th', { numeric: true }) || String(a.name).localeCompare(String(b.name), 'th'));
  const total = useMemo(() => sel.reduce((a, no) => a + listOf(no).length, 0), [sel, tg, who]); // eslint-disable-line react-hooks/exhaustive-deps
  const toggle = (no) => setSel((s) => (s.includes(no) ? s.filter((x) => x !== no) : [...s, no].sort((a, b) => Number(a) - Number(b))));

  const print = () => {
    const w = window.open('', '_blank'); if (!w) { setErr('เบราว์เซอร์บล็อกหน้าต่างพิมพ์ กรุณาอนุญาตป๊อปอัป'); return; }
    const fy = fyBEOf(todayStr()) || '2570';
    const page = (no) => { const l = listOf(no); const extra = Math.max(0, Number(blank) || 0);
      return `<section><h1>ทะเบียนรับยาเม็ดเสริมธาตุเหล็กและโฟลิก โครงการหญิงไทยแก้มแดง ปีงบประมาณ ${esc(fy)}</h1><div class="sub">หมู่ที่ ${esc(no)} ${esc(vname(no))} · ยา ${TABLETS} เม็ด/คน/ปี (สัปดาห์ละ 1 เม็ด) · ${who === 'remain' ? 'เฉพาะรายชื่อที่ยังไม่ได้รับยา' : 'รายชื่อทั้งหมด'} ${l.length} คน${date ? ` · วันที่ ${esc(fmtDate(date))}` : ''}</div>
<table><thead><tr><th style="width:26px">ที่</th><th>ชื่อ-สกุล</th><th style="width:34px">อายุ</th><th style="width:52px">บ้านเลขที่</th><th style="width:84px">เลขบัตร${mask ? ' (ปิดบัง)' : ''}</th><th style="width:34px">จำนวนเม็ด</th><th style="width:58px">วันที่รับยา</th><th style="width:78px">โทรศัพท์</th><th style="width:105px">ลายมือชื่อผู้รับยา</th><th style="width:44px">หมายเหตุ</th></tr></thead><tbody>
${l.map((p, i) => `<tr><td>${i + 1}</td><td class="l">${esc(p.name)}</td><td>${esc(ageOf(p.birth))}</td><td>${esc(p.hno || '')}</td><td>${esc(mask ? (p.mask || '') : (p.cid || ''))}</td><td>${TABLETS}</td><td></td><td></td><td></td><td></td></tr>`).join('')}
${Array.from({ length: extra }, (_, i) => `<tr><td>${l.length + i + 1}</td><td></td><td></td><td></td><td></td><td></td><td></td><td></td><td></td><td></td></tr>`).join('')}</tbody></table>
<div class="sig"><div>ลงชื่อ ................................................ ผู้จ่ายยา<br>(................................................)<br>วันที่ ......../......../........</div></div></section>`; };
    w.document.write(`<!doctype html><html lang="th"><head><meta charset="utf-8"><title>ทะเบียนรับยาเสริมธาตุเหล็ก</title><style>${ORG_CSS}@page{size:A4 portrait;margin:10mm}*{box-sizing:border-box}body{font-family:'TH Sarabun New','Sarabun','Noto Sans Thai',sans-serif;margin:0;color:#000;font-size:11pt}section{page-break-after:always}section:last-child{page-break-after:auto}h1{font-size:14pt;margin:4px 0 0;text-align:center}.sub{text-align:center;font-size:10.5pt;margin-bottom:5px}table{border-collapse:collapse;width:100%}th,td{border:1px solid #333;padding:0 4px;text-align:center;font-size:10pt;height:25px}th{background:#eee;height:auto;padding:2px 3px}td.l{text-align:left}thead{display:table-header-group}tr{page-break-inside:avoid}.sig{margin-top:10px;display:flex;justify-content:flex-end;font-size:10.5pt;page-break-inside:avoid}.sig div{text-align:center;width:260px;line-height:1.5}</style></head><body>${sel.map((no) => `${orgBand(fy)}${page(no)}`).join('')}<script>window.onload=function(){setTimeout(function(){window.print()},500)}<\/script></body></html>`);
    w.document.close();
  };

  // แบบฟอร์มรับยาเปล่า — ใช้เมื่อจ่ายยาให้ผู้ที่อยู่นอกรายชื่อกลุ่มเป้าหมาย: กรอกข้อมูลส่วนตัว (เลขบัตร อายุ บ้านเลขที่ หมู่ บ้าน เบอร์โทร) และลงชื่อรับยา
  const printBlank = () => {
    const w = window.open('', '_blank'); if (!w) { setErr('เบราว์เซอร์บล็อกหน้าต่างพิมพ์ กรุณาอนุญาตป๊อปอัป'); return; }
    const fy = fyBEOf(todayStr()) || '2570'; const n = Math.max(1, Math.min(40, Number(fRows) || 14)); const pg = Math.max(1, Math.min(20, Number(fPages) || 1));
    const one = (k) => `${orgBand(fy)}<h1>แบบบันทึกการรับยาเม็ดเสริมธาตุเหล็กและโฟลิก โครงการหญิงไทยแก้มแดง ปีงบประมาณ ${esc(fy)}</h1><div class="sub">สำหรับผู้รับยานอกรายชื่อกลุ่มเป้าหมาย · ยา ${TABLETS} เม็ด/คน/ปี · แผ่นที่ ${k}/${pg}</div><div class="hd">หมู่ที่ <span class="ln" style="width:42px"></span> ชื่อหมู่บ้าน <span class="ln" style="width:170px"></span> วันที่ <span class="ln" style="width:30px"></span>/<span class="ln" style="width:30px"></span>/<span class="ln" style="width:44px"></span></div>
<table><colgroup><col style="width:24px"><col style="width:150px"><col style="width:124px"><col style="width:32px"><col style="width:52px"><col style="width:38px"><col style="width:88px"><col style="width:38px"><col></colgroup><thead><tr><th>ที่</th><th>ชื่อ-สกุล</th><th>เลขประจำตัวประชาชน<br>13 หลัก</th><th>อายุ<br>(ปี)</th><th>บ้าน<br>เลขที่</th><th>หมู่ที่</th><th>เบอร์โทรศัพท์</th><th>จำนวน<br>เม็ด</th><th>ลายมือชื่อผู้รับยา</th></tr></thead><tbody>${Array.from({ length: n }, () => `<tr><td></td><td></td><td></td><td></td><td></td><td></td><td></td><td></td><td></td></tr>`).join('')}</tbody></table>
<div class="note">หมายเหตุ: สิทธิเบิก สปสช. ตามเกณฑ์คือหญิงไทยอายุ 13–45 ปี หากผู้รับยาอยู่นอกเกณฑ์ให้บันทึกหมายเหตุ · ข้อมูลส่วนบุคคลใช้เพื่อการให้บริการและติดตามผลเท่านั้น</div><div class="sig"><div>ลงชื่อ ................................................ ผู้จ่ายยา<br>(................................................)</div></div>`;
    w.document.write(`<!doctype html><html lang="th"><head><meta charset="utf-8"><title>แบบบันทึกการรับยา (เปล่า)</title><style>${ORG_CSS}@page{size:A4 portrait;margin:10mm}*{box-sizing:border-box}body{font-family:'TH Sarabun New','Sarabun','Noto Sans Thai',sans-serif;margin:0;color:#000;font-size:11pt}section{page-break-after:always}section:last-child{page-break-after:auto}h1{font-size:14pt;margin:3px 0 0;text-align:center}.sub{text-align:center;font-size:10.5pt;margin-bottom:3px}.hd{font-size:11.5pt;margin:2px 0 6px;white-space:nowrap}.ln{display:inline-block;border-bottom:1px dotted #000;height:14px;vertical-align:baseline}table{border-collapse:collapse;width:100%;table-layout:fixed}th,td{border:1px solid #333;text-align:center;font-size:10pt;height:${Math.max(26, Math.floor(760 / n))}px;padding:0 2px}th{background:#eee;height:auto;padding:3px 2px;line-height:1.15}.note{font-size:9.5pt;margin-top:4px}.sig{margin-top:6px;display:flex;justify-content:flex-end;font-size:10.5pt}.sig div{text-align:center;width:280px;line-height:1.4}</style></head><body>${Array.from({ length: pg }, (_, k) => `<section>${one(k + 1)}</section>`).join('')}<script>window.onload=function(){setTimeout(function(){window.print()},500)}<\/script></body></html>`);
    w.document.close();
  };

  const inp = 'rounded-lg border border-slate-300 px-2 py-1.5 text-sm';
  return (
    <Modal title="พิมพ์ทะเบียนรับยาเสริมธาตุเหล็ก (ลงชื่อรับยา)" wide onClose={onClose} footer={<div className="flex flex-wrap justify-end gap-2"><button type="button" onClick={printBlank} className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-slate-700 shadow ring-1 ring-slate-300 hover:bg-slate-50"><Printer className="h-4 w-4" /> พิมพ์แบบฟอร์มเปล่า (นอกกลุ่มเป้าหมาย)</button><button type="button" disabled={!tg || !sel.length || !total} onClick={print} className="inline-flex items-center gap-2 rounded-xl bg-pink-600 px-5 py-2.5 text-sm font-bold text-white shadow hover:bg-pink-700 disabled:opacity-50"><Printer className="h-4 w-4" /> พิมพ์ทะเบียน ({sel.length} หมู่ · {total} คน)</button></div>}>
      <div className="space-y-3 text-sm">
        <p className="text-xs text-slate-600">ใช้พิมพ์ให้ผู้รับยาลงชื่อ ณ จุดจ่ายยา แยกหน้ารายหมู่บ้าน เรียงตามบ้านเลขที่ มีช่องโทรศัพท์ ลายมือชื่อ วันที่รับยา และบรรทัดว่างเผื่อรายนอกรายชื่อ · เลือกเครื่องพิมพ์ “บันทึกเป็น PDF” ได้ถ้าต้องการไฟล์</p>
        {err && <div role="alert" className="rounded-lg bg-red-50 p-2 text-xs text-red-700">{err}</div>}
        {!tg ? <div className="flex items-center gap-2 text-slate-500"><Loader2 className="h-4 w-4 animate-spin" /> กำลังโหลดรายชื่อ…</div> : (<>
          <div>
            <div className="mb-1 flex items-center gap-2 font-semibold">หมู่บ้าน <button type="button" className="text-xs font-normal text-sky-700 underline" onClick={() => setSel(tg.nos)}>เลือกทั้งหมด</button><button type="button" className="text-xs font-normal text-sky-700 underline" onClick={() => setSel([])}>ล้าง</button></div>
            <div className="flex flex-wrap gap-1.5">{tg.nos.map((no) => <button key={no} type="button" aria-pressed={sel.includes(no)} onClick={() => toggle(no)} className={`rounded-full px-3 py-1.5 text-xs font-semibold ring-1 ${sel.includes(no) ? 'bg-rose-500 text-white ring-rose-500' : 'bg-white text-slate-700 ring-slate-200'}`}>หมู่ {no} {vname(no)} <span className="opacity-80">({listOf(no).length})</span></button>)}</div>
          </div>
          <div className="grid gap-3 sm:grid-cols-4">
            <label className="font-semibold">รายชื่อที่พิมพ์<select className={`${inp} mt-1 w-full`} value={who} onChange={(e) => setWho(e.target.value)}><option value="remain">เฉพาะที่ยังไม่ได้รับยา</option><option value="all">ทั้งหมด</option></select></label>
            <label className="font-semibold">บรรทัดว่างท้ายหน้า<input type="number" min="0" max="30" className={`${inp} mt-1 w-full`} value={blank} onChange={(e) => setBlank(e.target.value)} /></label>
            <label className="font-semibold">วันที่จ่ายยา (ถ้าระบุ)<input type="date" className={`${inp} mt-1 w-full`} value={date} onChange={(e) => setDate(e.target.value)} /></label>
            <label className="flex items-end gap-2 pb-2 font-semibold"><input type="checkbox" className="h-4 w-4" checked={mask} onChange={(e) => setMask(e.target.checked)} />ปิดบังเลขบัตร</label>
          </div>
        </>)}
        <div className="rounded-xl bg-amber-50 p-3 ring-1 ring-amber-200">
          <div className="mb-1.5 font-semibold text-amber-900">แบบฟอร์มรับยาเปล่า — จ่ายให้ผู้ที่อยู่นอกกลุ่มเป้าหมาย</div>
          <p className="mb-2 text-xs text-amber-900">A4 แนวตั้ง มีช่อง ชื่อ-สกุล · เลขบัตร 13 หลัก · อายุ · บ้านเลขที่ · หมู่ที่ · เบอร์โทร (ชื่อหมู่บ้าน/หมู่ที่/วันที่ เขียนที่หัวกระดาษ) · จำนวนเม็ด · ลายมือชื่อ (กดปุ่ม “พิมพ์แบบฟอร์มเปล่า” ด้านล่าง ไม่ต้องรอโหลดรายชื่อ)</p>
          <div className="flex flex-wrap gap-3"><label className="text-xs font-semibold">แถวต่อแผ่น<input type="number" min="1" max="40" className={`${inp} ml-2 w-20`} value={fRows} onChange={(e) => setFRows(e.target.value)} /></label><label className="text-xs font-semibold">จำนวนแผ่น<input type="number" min="1" max="20" className={`${inp} ml-2 w-20`} value={fPages} onChange={(e) => setFPages(e.target.value)} /></label></div>
        </div>
      </div>
    </Modal>
  );
}
