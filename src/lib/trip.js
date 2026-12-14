// งาน "เที่ยวปันสุข สุขใจ ไปกับ อสม. รพ.สต.บ้านหนองสนม"
// ข้อมูล: tripConfig/main (ตั้งค่าทริป) · tripTravelers (ผู้เดินทาง) · tripPayments (บันทึกการนำส่งเงิน)
import { VILLAGES } from '../config/villages';
import { ORG, ORG_CSS, orgBand } from './formHeader';
import { escH } from './surveyPrint';

export const TRIP_DEFAULT = {
  title: 'เที่ยวปันสุข สุขใจ ไปกับ อสม. รพ.สต.บ้านหนองสนม',
  destination: '', dateStart: '', dateEnd: '', fee: 200, villageFund: 2000,
  buses: [{ no: 1, name: 'รถคันที่ 1', seats: 40 }], insurer: '',
};
export const FUND_VILLAGES = VILLAGES.filter((v) => v.no !== 0);
export const villageName = (moo) => VILLAGES.find((v) => String(v.no) === String(moo))?.name || '';

// กลุ่มผู้เดินทาง: เจ้าหน้าที่ รพ.สต. = 'staff' · อสม. แยกตามหมู่ที่
export const TTYPES = ['โควต้า', 'ตัวแทน อสม.', 'ผู้ใหญ่บ้าน', 'ผู้ติดตาม', 'นายกเทศมนตรี', 'เจ้าหน้าที่เทศบาล', 'ผู้ติดตามเจ้าหน้าที่', 'ผู้ร่วมเดินทางอื่น'];
export const TYPE_GROUP = { 'โควต้า': 'vhv', 'ตัวแทน อสม.': 'vhv', 'ผู้ใหญ่บ้าน': 'vhv', 'ผู้ติดตาม': 'vhv', 'นายกเทศมนตรี': 'other', 'เจ้าหน้าที่เทศบาล': 'other', 'ผู้ติดตามเจ้าหน้าที่': 'staff', 'ผู้ร่วมเดินทางอื่น': 'other' };
export const tLabel = (t) => t.ttype || (t.group === 'staff' ? 'เจ้าหน้าที่ รพ.สต.' : 'โควต้า');
export const isNoFund = (k) => k === 'staff' || k === 'other';
export const gKey = (t) => (t.group === 'staff' ? 'staff' : t.group === 'other' ? 'other' : String(t.moo || '?'));
export const gLabel = (k) => (k === 'staff' ? 'เจ้าหน้าที่ รพ.สต.' : k === 'other' ? 'เทศบาล/ผู้ร่วมเดินทางอื่น' : k === '?' ? 'อสม. (ไม่ระบุหมู่)' : `อสม. หมู่ ${k}${villageName(k) ? ` ${villageName(k)}` : ''}`);
export const gOrder = (k) => (k === 'staff' ? -1 : k === 'other' ? 990 : k === '?' ? 999 : Number(k) || 998);
export const ageOf = (iso) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || '')); if (!m) return '';
  const t = new Date(); let a = t.getFullYear() - Number(m[1]); if (t.getMonth() + 1 < Number(m[2]) || (t.getMonth() + 1 === Number(m[2]) && t.getDate() < Number(m[3]))) a -= 1;
  return a >= 0 && a < 130 ? a : '';
};
const num = (x) => Number(x) || 0;

// สรุปผู้เดินทาง + เงิน แยกตามกลุ่ม
//  - ค่าลงทะเบียน: ควรเก็บ = จำนวนผู้เดินทาง × fee · เก็บแล้ว = ผู้ที่ติ๊กจ่ายแล้ว × fee · นำส่งแล้ว = ผลรวมบันทึกนำส่ง kind='person'
//  - เงินหมู่บ้าน: หมู่บ้านละ villageFund (เฉพาะหมู่ที่มีผู้เดินทาง หรือที่มีการนำส่งแล้ว) · นำส่งแล้ว = ผลรวมบันทึก kind='village'
export function summarizeTrip(travelers, payments, cfg) {
  const fee = num(cfg.fee), fund = num(cfg.villageFund); const m = new Map();
  const get = (k) => { if (!m.has(k)) m.set(k, { key: k, label: gLabel(k), count: 0, paid: 0, boarded: 0, insured: 0, expectedFee: 0, collected: 0, remitted: 0, fundExpected: 0, fundReceived: 0 }); return m.get(k); };
  FUND_VILLAGES.forEach((v) => get(String(v.no)));
  travelers.forEach((t) => { const g = get(gKey(t)); g.count += 1; if (t.paid) g.paid += 1; if (t.boarded) g.boarded += 1; if (t.idCard) g.insured += 1; });
  payments.forEach((p) => { const g = get(p.kind === 'village' ? String(p.moo || '?') : String(p.moo || 'staff')); if (p.kind === 'village') g.fundReceived += num(p.amount); else g.remitted += num(p.amount); });
  const rows = [...m.values()].sort((a, b) => gOrder(a.key) - gOrder(b.key));
  rows.forEach((g) => { g.expectedFee = g.count * fee; g.collected = g.paid * fee; g.fundExpected = isNoFund(g.key) ? 0 : fund; g.toRemit = g.collected - g.remitted; g.fundLeft = g.fundExpected - g.fundReceived; });
  const T = rows.reduce((a, g) => { Object.keys(g).forEach((k) => { if (typeof g[k] === 'number') a[k] = (a[k] || 0) + g[k]; }); return a; }, {});
  return { rows, total: T };
}

const CSS = (land) => `${ORG_CSS}@page{size:A4 ${land ? 'landscape' : 'portrait'};margin:12mm}*{box-sizing:border-box}body{margin:0;font-family:'TH Sarabun New','Sarabun','Noto Sans Thai',sans-serif;color:#000;font-size:12pt}
h1{font-size:15pt;margin:4px 0 0;text-align:center}.sub{text-align:center;font-size:11pt;margin-bottom:6px}table{border-collapse:collapse;width:100%;table-layout:fixed}th,td{border:1px solid #333;padding:2px 4px;overflow-wrap:anywhere;font-size:11pt;vertical-align:middle}th{background:#eee;text-align:center}thead{display:table-header-group}tr{page-break-inside:avoid}
.c{text-align:center}.r{text-align:right}.sec{page-break-after:always}.sec:last-child{page-break-after:auto}.gh td{background:#f3f3f3;font-weight:bold}.note{font-size:10.5pt;margin-top:6px}.sig{display:flex;justify-content:space-around;margin-top:22px;font-size:11.5pt;text-align:center}.sig div{width:44%}`;

// sections: [{ title, sub, head, widths(%), rows: [[...]] , groupRows?: true, foot?: html, align?: ['c','','r'] }]
export function openTripPrint({ cfg, sections, land = false, sign = false }) {
  const w = window.open('', '_blank'); if (!w) { window.alert('เบราว์เซอร์บล็อกหน้าต่างใหม่ — กรุณาอนุญาตป๊อปอัปสำหรับเว็บนี้แล้วลองอีกครั้ง'); return; }
  const when = [cfg.destination, cfg.dateStart ? `วันที่ ${cfg.dateStart.split('-').reverse().join('/')}${cfg.dateEnd && cfg.dateEnd !== cfg.dateStart ? ` – ${cfg.dateEnd.split('-').reverse().join('/')}` : ''}` : ''].filter(Boolean).join(' · ');
  const body = sections.map((s) => {
    const al = s.align || [];
    const trs = s.rows.map((r) => (r && r.__group ? `<tr class="gh"><td colspan="${s.head.length}">${escH(r.__group)}</td></tr>` : `<tr>${r.map((c, j) => `<td class="${al[j] || ''}">${escH(c)}</td>`).join('')}</tr>`)).join('') || `<tr><td colspan="${s.head.length}" class="c">ยังไม่มีข้อมูล</td></tr>`;
    return `<div class="sec">${orgBand(ORG.fy)}<h1>${escH(s.title)}</h1><div class="sub">${escH(cfg.title)}${when ? `<br>${escH(when)}` : ''}${s.sub ? `<br>${escH(s.sub)}` : ''}</div>
<table><colgroup>${s.widths.map((x) => `<col style="width:${x}%">`).join('')}</colgroup><thead><tr>${s.head.map((h) => `<th>${escH(h)}</th>`).join('')}</tr></thead><tbody>${trs}</tbody></table>${s.foot || ''}${sign ? '<div class="sig"><div>ลงชื่อ ........................................ ผู้จัดทำ<br>(........................................)</div><div>ลงชื่อ ........................................ ผู้ตรวจสอบ<br>(........................................)</div></div>' : ''}</div>`;
  }).join('');
  w.document.write(`<!doctype html><html lang="th"><head><meta charset="utf-8"><title>${escH(sections[0]?.title || 'รายงาน')}</title><style>${CSS(land)}</style></head><body>${body}<script>window.onload=function(){setTimeout(function(){window.print()},500)}<\/script></body></html>`);
  w.document.close();
}
