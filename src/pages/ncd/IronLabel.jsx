// สลากยา 80×50 มม. โครงการสาวไทยแก้มแดง — ไม่ระบุชื่อผู้รับยา · ตั้งค่า วันที่จ่าย/วันหมดอายุ/จำนวนเม็ด/จำนวนสลาก ก่อนพิมพ์
import { useMemo, useState } from 'react';
import { Printer } from 'lucide-react';
import { Modal } from '../../components/ui';
import { todayStr } from '../../lib/thai';
import { logoUrl } from '../../lib/formHeader';

const MON = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
const th = (v) => { if (!/^\d{4}-\d{2}-\d{2}$/.test(v || '')) return ''; const [y, m, d] = v.split('-'); return `${+d} ${MON[m - 1]} ${+y + 543}`; };
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const LS = 'ironLabelCfg';
const load = () => { try { return JSON.parse(localStorage.getItem(LS) || '{}'); } catch { return {}; } };

export const LABEL_CSS = `
.lb{width:80mm;height:50mm;padding:1.5mm 2.3mm;display:flex;flex-direction:column;overflow:hidden;border:.3mm solid #000;border-radius:2mm;background:#fff;color:#000;box-sizing:border-box;font-family:'Sarabun','TH Sarabun New','Noto Sans Thai',Tahoma,sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.lb *{box-sizing:border-box;margin:0;padding:0}
.lb .hd{display:flex;align-items:center;gap:1.8mm;border-bottom:.4mm solid #000;padding-bottom:.8mm}
.lb .hd img{width:10mm;height:10mm;object-fit:contain;filter:grayscale(1)}
.lb .t{flex:1;line-height:1.15}.lb .u{font-size:2.75mm;font-weight:800;white-space:nowrap}.lb .p{font-size:2.5mm;white-space:nowrap}
.lb .pj{margin-top:.8mm;background:#000;color:#fff;border-radius:1mm;text-align:center;font-size:3.1mm;font-weight:800;line-height:1.25}
.lb .dr{margin-top:.8mm;display:flex;justify-content:space-between;align-items:baseline}.lb .dr b{font-size:4.3mm;line-height:1.1}.lb .dr span{font-size:2.7mm}
.lb .us{margin-top:.7mm;border:.5mm solid #000;border-radius:1.5mm;padding:.6mm 1.5mm;text-align:center;line-height:1.15}
.lb .us .a{font-size:5.2mm;font-weight:800}.lb .us .b{font-size:3mm;font-weight:600}
.lb .nt{margin-top:.8mm;font-size:2.9mm;line-height:1.2}.lb .nt li{list-style:none;padding-left:2.6mm;position:relative}.lb .nt li:before{content:'•';position:absolute;left:.4mm}
.lb .ft{margin-top:auto;display:flex;justify-content:space-between;font-size:2.7mm;border-top:.25mm dashed #000;padding-top:.7mm;line-height:1.2;white-space:nowrap}
.lb .ft i{display:inline-block;font-style:normal;font-weight:700;border-bottom:.25mm solid #000;min-width:7mm;text-align:center;padding:0 .8mm}`;

export function labelHtml({ dispense, expire, qty }) {
  const lg = logoUrl();
  return `<div class="lb"><div class="hd">${lg ? `<img src="${esc(lg)}" alt="">` : ''}<div class="t"><div class="u">โรงพยาบาลส่งเสริมสุขภาพตำบลบ้านหนองสนม</div><div class="p">กองสาธารณสุข องค์การบริหารส่วนจังหวัดสกลนคร</div><div class="p">โทรศัพท์ 042-704561</div></div></div>
<div class="pj">โครงการ “สาวไทยแก้มแดง”</div>
<div class="dr"><b>ยาเม็ดเสริมธาตุเหล็กและโฟลิก</b><span>(Ferrofolic)</span></div>
<div class="us"><div class="a">สัปดาห์ละ 1 เม็ด</div><div class="b">วันเดียวกันทุกสัปดาห์ · หลังอาหารหรือก่อนนอน</div></div>
<ul class="nt"><li>อุจจาระสีดำเข้ม เป็นเรื่องปกติจากธาตุเหล็ก</li><li>ไม่กินพร้อมนม ชา กาแฟ · เก็บให้พ้นมือเด็ก</li></ul>
<div class="ft"><span>จ่าย <i style="min-width:${dispense ? 0 : 15}mm">${esc(th(dispense))}</i></span><span>จำนวน <i>${esc(qty || '')}</i> เม็ด</span><span>หมดอายุ <i style="min-width:${expire ? 0 : 15}mm">${esc(th(expire))}</i></span></div></div>`;
}

export default function IronLabel({ onClose }) {
  const saved = useMemo(load, []);
  const [dispense, setDispense] = useState(todayStr());
  const [expire, setExpire] = useState(saved.expire || '');
  const [qty, setQty] = useState(saved.qty || '');
  const [n, setN] = useState(1);
  const html = labelHtml({ dispense, expire, qty });
  const doPrint = () => {
    try { localStorage.setItem(LS, JSON.stringify({ expire, qty })); } catch { /* ignore */ }
    const w = window.open('', '_blank');
    if (!w) { alert('เบราว์เซอร์บล็อกหน้าต่างพิมพ์ — กรุณาอนุญาต pop-up'); return; }
    const cnt = Math.max(1, Math.min(200, Number(n) || 1));
    w.document.write(`<!DOCTYPE html><html lang="th"><head><meta charset="utf-8"><title>สลากยา สาวไทยแก้มแดง</title><style>@page{size:80mm 50mm;margin:0}html,body{margin:0;padding:0}.pg{width:80mm;height:50mm;page-break-after:always;overflow:hidden}${LABEL_CSS}</style></head><body>${Array(cnt).fill(`<div class="pg">${html}</div>`).join('')}<script>window.onload=function(){setTimeout(function(){window.print()},400)}<\/script></body></html>`);
    w.document.close();
  };
  const inp = 'mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm';
  return (
    <Modal title="พิมพ์สลากยา สาวไทยแก้มแดง (80×50 มม.)" onClose={onClose} wide footer={<button type="button" onClick={doPrint} className="inline-flex items-center gap-2 rounded-xl bg-pink-600 px-5 py-2.5 text-sm font-bold text-white shadow hover:bg-pink-700"><Printer className="h-4 w-4" /> พิมพ์สลาก {Number(n) > 1 ? `${n} ดวง` : ''}</button>}>
      <div className="grid gap-3 sm:grid-cols-4">
        <label className="text-sm font-semibold text-slate-700">วันที่จ่ายยา<input type="date" className={inp} value={dispense} onChange={(e) => setDispense(e.target.value)} /></label>
        <label className="text-sm font-semibold text-slate-700">วันหมดอายุ<input type="date" className={inp} value={expire} onChange={(e) => setExpire(e.target.value)} /></label>
        <label className="text-sm font-semibold text-slate-700">จำนวนเม็ด<input type="number" min="1" className={inp} placeholder="เว้นว่าง = เขียนมือ" value={qty} onChange={(e) => setQty(e.target.value)} /></label>
        <label className="text-sm font-semibold text-slate-700">จำนวนสลาก<input type="number" min="1" max="200" className={inp} value={n} onChange={(e) => setN(e.target.value)} /></label>
      </div>
      <p className="mt-2 text-xs text-slate-500">ไม่ระบุชื่อผู้รับยา · ตั้งกระดาษ 80×50 มม. ขนาดจริง (ไม่ย่อ/ขยาย) · วันหมดอายุและจำนวนเม็ดจะจำค่าล่าสุดไว้ในเครื่องนี้</p>
      <div className="mt-3 overflow-x-auto rounded-xl bg-slate-200 p-4">
        <style>{LABEL_CSS}</style>
        <div className="mx-auto" style={{ width: '80mm' }} dangerouslySetInnerHTML={{ __html: html }} />
      </div>
    </Modal>
  );
}
