// แบบฟอร์มพิมพ์ลงชื่อรับบริการคัดกรองไวรัสตับอักเสบ บี/ซี — (1) รายชื่อผู้ที่ยังไม่ได้ตรวจแยกหมู่บ้าน (2) แบบฟอร์มเปล่านอกรายชื่อ — A4 แนวตั้ง
import { useEffect, useMemo, useState } from 'react';
import { Loader2, Printer } from 'lucide-react';
import { Modal } from '../../components/ui';
import { fmtDate, todayStr } from '../../lib/thai';
import { hepTargetStatus } from '../../lib/ncdPublic';
import { ORG_CSS, fyBEOf, orgBand } from '../../lib/formHeader';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ageOf = (b) => { const x = String(b || '').split('-').map(Number); if (!x[0]) return ''; const n = new Date(); let a = n.getFullYear() - x[0]; if (n.getMonth() + 1 < x[1] || (n.getMonth() + 1 === x[1] && n.getDate() < x[2])) a -= 1; return a; };
const CSS = `${ORG_CSS}@page{size:A4 portrait;margin:10mm}*{box-sizing:border-box}body{font-family:'TH Sarabun New','Sarabun','Noto Sans Thai',sans-serif;margin:0;color:#000;font-size:11pt}section{page-break-after:always}section:last-child{page-break-after:auto}section.fill{display:flex;flex-direction:column;height:274mm;overflow:hidden}.fill .tw{flex:1 1 auto;min-height:0}.fill table{height:100%}h1{font-size:14pt;margin:3px 0 0;text-align:center}.sub{text-align:center;font-size:10.5pt;margin-bottom:3px}.hd{font-size:11.5pt;margin:2px 0 6px;white-space:nowrap}.ln{display:inline-block;border-bottom:1px dotted #000;height:14px;vertical-align:baseline}table{border-collapse:collapse;width:100%;table-layout:fixed}th,td{border:1px solid #333;text-align:center;font-size:10pt;padding:0 2px;overflow:hidden}td.l{text-align:left;padding-left:4px}.rs{font-size:8.5pt;line-height:1.2;text-align:left;padding-left:5px;white-space:nowrap}th{background:#eee;padding:3px 2px;line-height:1.15}thead{display:table-header-group}tr{page-break-inside:avoid}.note{font-size:9.5pt;margin-top:4px}.sig{margin-top:6px;display:flex;justify-content:flex-end;font-size:10.5pt;page-break-inside:avoid}.sig div{text-align:center;width:280px;line-height:1.4}`;
const SCRIPT = '<script>window.onload=function(){setTimeout(function(){window.print()},500)}<\/script>';

export default function HepRegister({ villages, onClose }) {
  const [tg, setTg] = useState(null); const [err, setErr] = useState('');
  const [fRows, setFRows] = useState(0); const [fPages, setFPages] = useState(2);
  const [sel, setSel] = useState([]); const [who, setWho] = useState('remain'); const [blank, setBlank] = useState(4); const [date, setDate] = useState(''); const [mask, setMask] = useState(true);
  const vname = (no) => (villages || []).find((v) => String(v.no) === String(no))?.name || '';
  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const head = await hepTargetStatus({}); const nos = Object.keys(head?.villages || {}).sort((a, b) => Number(a) - Number(b)); const out = {};
        await Promise.all(nos.map(async (v) => { const r = await hepTargetStatus({ v }); out[v] = r?.people || []; }));
        if (live) { setTg({ nos, people: out }); setSel(nos); }
      } catch (e) { if (live) { setTg({ nos: [], people: {} }); setErr(e.message || 'โหลดรายชื่อไม่สำเร็จ'); } }
    })();
    return () => { live = false; };
  }, []);
  const listOf = (no) => (tg?.people?.[no] || []).filter((p) => (who === 'all' ? true : who === 'none' ? !p.b && !p.c : !(p.b && p.c))).sort((a, b) => String(a.hno || '').localeCompare(String(b.hno || ''), 'th', { numeric: true }) || String(a.name).localeCompare(String(b.name), 'th'));
  const total = useMemo(() => sel.reduce((a, no) => a + listOf(no).length, 0), [sel, tg, who]); // eslint-disable-line react-hooks/exhaustive-deps
  const toggle = (no) => setSel((s) => (s.includes(no) ? s.filter((x) => x !== no) : [...s, no].sort((a, b) => Number(a) - Number(b))));
  const fy = fyBEOf(todayStr()) || '2570';
  const open = (title, body, script = SCRIPT) => { const w = window.open('', '_blank'); if (!w) { setErr('เบราว์เซอร์บล็อกหน้าต่างพิมพ์ กรุณาอนุญาตป๊อปอัป'); return; } w.document.write(`<!doctype html><html lang="th"><head><meta charset="utf-8"><title>${title}</title><style>${CSS}</style></head><body>${body}${script}</body></html>`); w.document.close(); };
  const H1 = `แบบลงชื่อรับบริการคัดกรองไวรัสตับอักเสบ บี (HBsAg) และ ซี (Anti-HCV) ปีงบประมาณ ${esc(fy)}`;
  const WHO = { remain: 'เฉพาะผู้ที่ยังตรวจไม่ครบ', none: 'เฉพาะผู้ที่ยังไม่เคยตรวจเลย', all: 'รายชื่อทั้งหมด' };

  const print = () => {
    const page = (no) => { const l = listOf(no); const extra = Math.max(0, Number(blank) || 0); const rh = 25;
      const row = (p, i) => `<tr style="height:${rh}px"><td>${i + 1}</td><td class="l">${esc(p.name)}</td><td>${esc(ageOf(p.birth))}</td><td>${esc(p.hno || '')}</td><td>${esc(mask ? (p.mask || '') : (p.cid || ''))}</td><td>${esc(p.phone || '')}</td><td>${p.b ? '✓ แล้ว' : '☐'}</td><td>${p.c ? '✓ แล้ว' : '☐'}</td><td></td></tr>`;
      return `<section>${orgBand(fy)}<h1>${H1}</h1><div class="sub">กลุ่มเป้าหมาย: ผู้เกิดก่อน พ.ศ. 2535 (ตรวจครั้งเดียวตลอดชีวิต) · ${WHO[who]} ${l.length} คน${date ? ` · วันที่ ${esc(fmtDate(date))}` : ''}</div><div class="hd">หมู่ที่ <b>${esc(no)}</b> ชื่อหมู่บ้าน <b>${esc(vname(no))}</b></div>
<table><colgroup><col style="width:26px"><col style="width:150px"><col style="width:32px"><col style="width:54px"><col style="width:112px"><col style="width:82px"><col style="width:42px"><col style="width:42px"><col></colgroup><thead><tr><th>ที่</th><th>ชื่อ-สกุล</th><th>อายุ<br>(ปี)</th><th>บ้าน<br>เลขที่</th><th>เลขบัตรประชาชน${mask ? '<br>(ปิดบัง)' : ''}</th><th>เบอร์โทรศัพท์</th><th>ตรวจ<br>บี</th><th>ตรวจ<br>ซี</th><th>ลายมือชื่อผู้รับบริการ</th></tr></thead><tbody>
${l.map(row).join('')}${Array.from({ length: extra }, (_, i) => `<tr style="height:${rh}px"><td></td><td></td><td></td><td></td><td></td><td></td><td></td><td></td><td></td></tr>`).join('')}</tbody></table>
<div class="note">✓ แล้ว = เคยตรวจแล้ว (ไม่ต้องตรวจซ้ำ) · ☐ = ยังไม่เคยตรวจ · แถวว่างท้ายหน้าไว้เผื่อรายนอกรายชื่อ</div><div class="sig"><div>ลงชื่อ ................................................ ผู้ให้บริการ<br>(................................................)<br>วันที่ ......../......../........</div></div></section>`; };
    open('แบบลงชื่อรับบริการคัดกรองไวรัสตับอักเสบ', sel.map(page).join(''));
  };

  const printBlank = () => {
    const nIn = Number(fRows) || 0; const n = nIn > 0 ? Math.min(40, nIn) : 12; const auto = nIn <= 0; const pg = Math.max(1, Math.min(20, Number(fPages) || 1));
    const res = '<div class="rs">☐ ปกติ</div><div class="rs">☐ ผิดปกติ</div>';
    const one = (k) => `<section class="fill">${orgBand(fy)}<h1>${H1}</h1><div class="sub">แบบฟอร์มเปล่า สำหรับผู้รับบริการนอกรายชื่อกลุ่มเป้าหมาย · แผ่นที่ ${k}/${pg} · แบบ v4</div><div class="hd">หมู่ที่ <span class="ln" style="width:42px"></span> ชื่อหมู่บ้าน <span class="ln" style="width:170px"></span> วันที่ <span class="ln" style="width:30px"></span>/<span class="ln" style="width:30px"></span>/<span class="ln" style="width:44px"></span></div>
<div class="tw"><table><colgroup><col style="width:2.7%"><col style="width:19.5%"><col style="width:16.5%"><col style="width:3.6%"><col style="width:5.8%"><col style="width:4.3%"><col style="width:9.6%"><col style="width:9%"><col style="width:9%"><col></colgroup><thead><tr><th>ที่</th><th>ชื่อ-สกุล</th><th>เลขประจำตัวประชาชน<br>13 หลัก</th><th>อายุ<br>(ปี)</th><th>บ้าน<br>เลขที่</th><th>หมู่ที่</th><th>เบอร์โทรศัพท์</th><th>ผลตรวจ<br>บี (HBsAg)</th><th>ผลตรวจ<br>ซี (Anti-HCV)</th><th>ลายมือชื่อผู้รับบริการ</th></tr></thead><tbody>${Array.from({ length: n }, () => `<tr><td></td><td></td><td></td><td></td><td></td><td></td><td></td><td>${res}</td><td>${res}</td><td></td></tr>`).join('')}</tbody></table></div>
<div class="note">ผลตรวจ: ทำเครื่องหมาย ✓ ใน ☐ ปกติ หรือ ☐ ผิดปกติ ของแต่ละโรค · กลุ่มเป้าหมาย: ผู้เกิดก่อน พ.ศ. 2535 ตรวจครั้งเดียวตลอดชีวิต · ผู้ที่เคยตรวจแล้วไม่ต้องตรวจซ้ำ · ข้อมูลส่วนบุคคลใช้เพื่อการให้บริการและติดตามผลเท่านั้น</div><div class="sig"><div>ลงชื่อ ................................................ ผู้ให้บริการ<br>(................................................)</div></div></section>`;
    // โหมดอัตโนมัติ: เพิ่มแถวต่อท้ายจนเต็มแผ่น A4 (ไม่ล้นหน้า) แล้วยืดแถวให้พอดีขอบล่าง — ประหยัดกระดาษ
    const fit = `<script>window.onload=function(){${auto ? `document.body.style.width='190mm';document.querySelectorAll('section.fill').forEach(function(sec){var tw=sec.querySelector('.tw'),t=sec.querySelector('table'),tb=t.tBodies[0];t.style.height='auto';var avail=tw.clientHeight,row=tb.rows[0].outerHTML,rh=tb.rows[0].offsetHeight,g=0;while(g<80&&t.offsetHeight+rh<=avail-6){tb.insertAdjacentHTML('beforeend',row);g++;}t.style.height='100%';});` : ''}setTimeout(function(){window.print()},500)}<\/script>`;
    open('แบบลงชื่อรับบริการ (เปล่า)', Array.from({ length: pg }, (_, k) => one(k + 1)).join(''), fit);
  };

  const inp = 'rounded-lg border border-slate-300 px-2 py-1.5 text-sm';
  return (
    <Modal title="พิมพ์แบบฟอร์มลงชื่อรับบริการคัดกรองไวรัสตับอักเสบ" wide onClose={onClose} footer={<div className="flex flex-wrap justify-end gap-2"><button type="button" onClick={printBlank} className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-slate-700 shadow ring-1 ring-slate-300 hover:bg-slate-50"><Printer className="h-4 w-4" /> พิมพ์แบบฟอร์มเปล่า (นอกรายชื่อ)</button><button type="button" disabled={!tg || !sel.length || !total} onClick={print} className="inline-flex items-center gap-2 rounded-xl bg-amber-600 px-5 py-2.5 text-sm font-bold text-white shadow hover:bg-amber-700 disabled:opacity-50"><Printer className="h-4 w-4" /> พิมพ์รายชื่อ ({sel.length} หมู่ · {total} คน)</button></div>}>
      <div className="space-y-3 text-sm">
        <p className="text-xs text-slate-600">พิมพ์ให้ผู้รับบริการลงชื่อ แยกหน้ารายหมู่บ้าน เรียงตามบ้านเลขที่ แสดงว่าตรวจ บี/ซี แล้วหรือยัง (✓ แล้ว / ☐ ยัง) · เลือกเครื่องพิมพ์ “บันทึกเป็น PDF” ได้ถ้าต้องการไฟล์</p>
        {err && <div role="alert" className="rounded-lg bg-red-50 p-2 text-xs text-red-700">{err}</div>}
        {!tg ? <div className="flex items-center gap-2 text-slate-500"><Loader2 className="h-4 w-4 animate-spin" /> กำลังโหลดรายชื่อ…</div> : (<>
          <div>
            <div className="mb-1 flex items-center gap-2 font-semibold">หมู่บ้าน <button type="button" className="text-xs font-normal text-sky-700 underline" onClick={() => setSel(tg.nos)}>เลือกทั้งหมด</button><button type="button" className="text-xs font-normal text-sky-700 underline" onClick={() => setSel([])}>ล้าง</button></div>
            <div className="flex flex-wrap gap-1.5">{tg.nos.map((no) => <button key={no} type="button" aria-pressed={sel.includes(no)} onClick={() => toggle(no)} className={`rounded-full px-3 py-1.5 text-xs font-semibold ring-1 ${sel.includes(no) ? 'bg-amber-500 text-white ring-amber-500' : 'bg-white text-slate-700 ring-slate-200'}`}>หมู่ {no} {vname(no)} <span className="opacity-80">({listOf(no).length})</span></button>)}</div>
          </div>
          <div className="grid gap-3 sm:grid-cols-4">
            <label className="font-semibold">รายชื่อที่พิมพ์<select className={`${inp} mt-1 w-full`} value={who} onChange={(e) => setWho(e.target.value)}><option value="remain">ยังตรวจไม่ครบ (บี หรือ ซี)</option><option value="none">ยังไม่เคยตรวจเลย</option><option value="all">ทั้งหมด</option></select></label>
            <label className="font-semibold">บรรทัดว่างท้ายหน้า<input type="number" min="0" max="30" className={`${inp} mt-1 w-full`} value={blank} onChange={(e) => setBlank(e.target.value)} /></label>
            <label className="font-semibold">วันที่ (ถ้าระบุ)<input type="date" className={`${inp} mt-1 w-full`} value={date} onChange={(e) => setDate(e.target.value)} /></label>
            <label className="flex items-end gap-2 pb-2 font-semibold"><input type="checkbox" className="h-4 w-4" checked={mask} onChange={(e) => setMask(e.target.checked)} />ปิดบังเลขบัตร</label>
          </div>
        </>)}
        <div className="rounded-xl bg-amber-50 p-3 ring-1 ring-amber-200">
          <div className="mb-1.5 font-semibold text-amber-900">แบบฟอร์มเปล่า — สำหรับผู้อยู่นอกรายชื่อ</div>
          <p className="mb-2 text-xs text-amber-900">A4 แนวตั้ง มีช่อง ชื่อ-สกุล · เลขบัตร 13 หลัก · อายุ · บ้านเลขที่ · หมู่ที่ · เบอร์โทร · ผลตรวจ บี/ซี (☐ ปกติ ☐ ผิดปกติ) · ลายมือชื่อ (ชื่อหมู่บ้าน/หมู่ที่/วันที่ เขียนที่หัวกระดาษ) — กดปุ่ม “พิมพ์แบบฟอร์มเปล่า” ด้านล่าง ไม่ต้องรอโหลดรายชื่อ</p>
          <div className="flex flex-wrap gap-3"><label className="text-xs font-semibold">แถวต่อแผ่น (0 = เต็มแผ่นอัตโนมัติ)<input type="number" min="0" max="40" className={`${inp} ml-2 w-20`} value={fRows} onChange={(e) => setFRows(e.target.value)} /></label><label className="text-xs font-semibold">จำนวนแผ่น<input type="number" min="1" max="20" className={`${inp} ml-2 w-20`} value={fPages} onChange={(e) => setFPages(e.target.value)} /></label></div>
        </div>
      </div>
    </Modal>
  );
}
