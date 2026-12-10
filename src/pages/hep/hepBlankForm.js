// แบบฟอร์มเปล่าลงชื่อรับบริการคัดกรองไวรัสตับอักเสบ — A4 แนวตั้ง ขอบตามแบบราชการ: ซ้าย/ขวา/บน/ล่าง 2 ซม.
// กำหนดความสูงทุกส่วนเป็นมิลลิเมตร (ไม่พึ่งการวัดด้วยสคริปต์) ตารางจึงเต็มพื้นที่พอดี ไม่ล้นไม่เหลือ
import { ORG_CSS, orgBand } from '../../lib/formHeader';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const PAGE_H = 257; // 297 - 20 - 20
const HDR = 37; const THEAD = 11; const FOOT = 21; const SAFE = 2; const MIN_ROW = 8.3;
export const ROWS_H = PAGE_H - HDR - THEAD - FOOT - SAFE; // พื้นที่แถวข้อมูล (มม.)
export const MAX_ROWS = Math.floor(ROWS_H / MIN_ROW);

export function blankFormCss() {
  return `${ORG_CSS}@page{size:A4 portrait;margin:20mm}*{box-sizing:border-box}html,body{margin:0;padding:0}body{font-family:'TH Sarabun New','Sarabun','Noto Sans Thai',sans-serif;color:#000;font-size:11pt}
.pg{width:170mm;height:${PAGE_H}mm;overflow:hidden;page-break-after:always}.pg:last-child{page-break-after:auto}
.hdr{width:170mm;height:${HDR}mm;overflow:hidden}.hdr h1{font-size:13.5pt;margin:3px 0 0;text-align:center;line-height:1.25}.sub{text-align:center;font-size:10.5pt;margin-bottom:3px}.hd{font-size:11.5pt;margin:2px 0 0;white-space:nowrap}.ln{display:inline-block;border-bottom:1px dotted #000;height:14px;vertical-align:baseline}
table{border-collapse:collapse;width:100%;table-layout:fixed}th,td{border:1px solid #333;text-align:center;font-size:10pt;padding:0 2px;overflow:hidden}th{background:#eee;line-height:1.15}td.l{text-align:left;padding-left:4px}td.dn{font-size:9pt}thead tr{height:${THEAD}mm}
.rs{font-size:8.5pt;line-height:1.2;text-align:left;padding-left:5px;white-space:nowrap}
.ft{height:${FOOT}mm;overflow:hidden}.note{font-size:9.5pt;margin-top:2px;line-height:1.25}.sig{margin-top:3px;display:flex;justify-content:flex-end;font-size:10.5pt}.sig div{text-align:center;width:340px;white-space:nowrap;line-height:1.35}`;
}

// nIn: จำนวนแถวต่อแผ่น (0 = เต็มแผ่นสูงสุด) · pg: จำนวนแผ่น
export function blankFormBody({ fy, nIn = 0, pages = 1 }) {
  const n = nIn > 0 ? Math.min(MAX_ROWS, Math.floor(nIn)) : MAX_ROWS; const rowH = (ROWS_H / n).toFixed(3);
  const res = '<div class="rs">☐ ปกติ</div><div class="rs">☐ ผิดปกติ</div>';
  const H1 = `แบบลงชื่อรับบริการคัดกรองไวรัสตับอักเสบ บี (HBsAg) และ ซี (Anti-HCV) ปีงบประมาณ ${esc(fy)}`;
  const one = (k) => `<section class="pg"><div class="hdr">${orgBand(fy)}<h1>${H1}</h1><div class="sub">แบบฟอร์มเปล่า สำหรับผู้รับบริการนอกรายชื่อกลุ่มเป้าหมาย · แผ่นที่ ${k}/${pages}</div><div class="hd">หมู่ที่ <span class="ln" style="width:42px"></span> ชื่อหมู่บ้าน <span class="ln" style="width:170px"></span> วันที่ <span class="ln" style="width:30px"></span>/<span class="ln" style="width:30px"></span>/<span class="ln" style="width:44px"></span></div></div>
<table><colgroup><col style="width:3%"><col style="width:20%"><col style="width:17%"><col style="width:4%"><col style="width:6%"><col style="width:4.5%"><col style="width:10%"><col style="width:9.5%"><col style="width:9.5%"><col></colgroup><thead><tr><th>ที่</th><th>ชื่อ-สกุล</th><th>เลขประจำตัวประชาชน<br>13 หลัก</th><th>อายุ<br>(ปี)</th><th>บ้าน<br>เลขที่</th><th>หมู่ที่</th><th>เบอร์โทรศัพท์</th><th>ผลตรวจ<br>บี (HBsAg)</th><th>ผลตรวจ<br>ซี (Anti-HCV)</th><th>ลายมือชื่อผู้รับบริการ</th></tr></thead><tbody>${Array.from({ length: n }, () => `<tr style="height:${rowH}mm"><td></td><td></td><td></td><td></td><td></td><td></td><td></td><td>${res}</td><td>${res}</td><td></td></tr>`).join('')}</tbody></table>
<div class="ft"><div class="note">ผลตรวจ: ทำเครื่องหมาย ✓ ใน ☐ ปกติ หรือ ☐ ผิดปกติ ของแต่ละโรค · กลุ่มเป้าหมาย: ผู้เกิดก่อน พ.ศ. 2535 ตรวจครั้งเดียวตลอดชีวิต · ผู้ที่เคยตรวจแล้วไม่ต้องตรวจซ้ำ · ข้อมูลส่วนบุคคลใช้เพื่อการให้บริการและติดตามผลเท่านั้น</div><div class="sig"><div>ลงชื่อ ................................................ ผู้ให้บริการ<br>(................................................)</div></div></div></section>`;
  return Array.from({ length: pages }, (_, k) => one(k + 1)).join('');
}

// ---- แบบฟอร์มรายชื่อ (ลงผลตรวจ) — โครงเดียวกับแบบเปล่า: 22 แถว/แผ่น เติมแถวว่างท้ายหน้าให้เต็ม ----
// groups: [{ no, name, rows: [{ name, age, hno, cid, phone, b, c }] }] · b/c = true เมื่อตรวจแล้ว
export function listFormBody({ fy, groups, who = '', date = '', fillBlank = true }) {
  const n = MAX_ROWS; const rowH = (ROWS_H / n).toFixed(3); const res = '<div class="rs">☐ ปกติ</div><div class="rs">☐ ผิดปกติ</div>'; const done = '<td class="dn">ตรวจแล้ว</td>';
  const H1 = `แบบลงชื่อรับบริการคัดกรองไวรัสตับอักเสบ บี (HBsAg) และ ซี (Anti-HCV) ปีงบประมาณ ${esc(fy)}`;
  const pages = [];
  groups.forEach((g) => { const chunks = []; for (let i = 0; i < g.rows.length; i += n) chunks.push(g.rows.slice(i, i + n)); chunks.forEach((c, k) => pages.push({ g, c, k, of: chunks.length, start: k * n })); });
  const head = '<colgroup><col style="width:3%"><col style="width:21%"><col style="width:4%"><col style="width:6%"><col style="width:16%"><col style="width:11.5%"><col style="width:9.5%"><col style="width:9.5%"><col></colgroup><thead><tr><th>ที่</th><th>ชื่อ-สกุล</th><th>อายุ<br>(ปี)</th><th>บ้าน<br>เลขที่</th><th>เลขบัตรประชาชน</th><th>เบอร์โทรศัพท์</th><th>ผลตรวจ<br>บี (HBsAg)</th><th>ผลตรวจ<br>ซี (Anti-HCV)</th><th>ลายมือชื่อผู้รับบริการ</th></tr></thead>';
  return pages.map(({ g, c, k, of, start }) => {
    const data = c.map((p, i) => `<tr style="height:${rowH}mm"><td>${start + i + 1}</td><td class="l">${esc(p.name)}</td><td>${esc(p.age)}</td><td>${esc(p.hno)}</td><td>${esc(p.cid)}</td><td>${esc(p.phone)}</td>${p.b ? done : `<td>${res}</td>`}${p.c ? done : `<td>${res}</td>`}<td></td></tr>`);
    const blanks = fillBlank ? Array.from({ length: n - c.length }, () => `<tr style="height:${rowH}mm"><td></td><td></td><td></td><td></td><td></td><td></td><td>${res}</td><td>${res}</td><td></td></tr>`) : [];
    return `<section class="pg"><div class="hdr">${orgBand(fy)}<h1>${H1}</h1><div class="sub">ผู้เกิดก่อน พ.ศ. 2535${who ? ` · ${esc(who)}` : ''} ${g.rows.length} คน${date ? ` · วันที่ ${esc(date)}` : ''}${of > 1 ? ` · แผ่นที่ ${k + 1}/${of}` : ''}</div><div class="hd">หมู่ที่ <b>${esc(g.no)}</b> ชื่อหมู่บ้าน <b>${esc(g.name)}</b></div></div>
<table>${head}<tbody>${data.concat(blanks).join('')}</tbody></table>
<div class="ft"><div class="note">ผลตรวจ: ทำเครื่องหมาย ✓ ใน ☐ ปกติ หรือ ☐ ผิดปกติ ของแต่ละโรค · “ตรวจแล้ว” = เคยตรวจแล้ว ไม่ต้องตรวจซ้ำ · แถวว่างท้ายหน้าไว้เผื่อรายนอกรายชื่อ · ข้อมูลส่วนบุคคลใช้เพื่อการให้บริการและติดตามผลเท่านั้น</div><div class="sig"><div>ลงชื่อ ................................................ ผู้ให้บริการ<br>(................................................)</div></div></div></section>`;
  }).join('');
}
