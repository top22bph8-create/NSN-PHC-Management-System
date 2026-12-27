// พิมพ์รายชื่อกลุ่มเป้าหมาย NCD (ทำแล้ว / ยังไม่ทำ) — A4 แนวนอน บันทึกเป็น PDF ได้จากหน้าต่างพิมพ์
// หน้าแรก = ปกทะเบียน จำแนกรายหมู่บ้าน · หลังจากนั้นแต่ละหมู่บ้านขึ้นหน้าใหม่ มีคอลัมน์ บ้านเลขที่ + หมู่ที่ · ตัวอักษรใหญ่ให้ อสม. อ่านง่าย
import { escH } from './surveyPrint';

const num = (x) => { const n = parseInt(String(x ?? '').replace(/\D/g, ''), 10); return Number.isFinite(n) ? n : 1e9; };
const byHouse = (a, b) => String(a ?? '').localeCompare(String(b ?? ''), 'th', { numeric: true });

// head ต้องมีคอลัมน์ "หมู่ที่" เพื่อแยกรายหมู่บ้าน; vnames = { '6': 'หนองสนม' }
export function openNcdRosterPrint({ title, sub, head, rows, widths, vnames = {}, kind = 'todo' }) {
  const w = window.open('', '_blank');
  if (!w) { window.alert('เบราว์เซอร์บล็อกหน้าต่างใหม่ — กรุณาอนุญาตป๊อปอัปสำหรับเว็บนี้แล้วลองอีกครั้ง'); return; }
  let logo = ''; try { logo = new URL('logo.png', document.baseURI).href; } catch { /* ไม่มีโลโก้ก็พิมพ์ได้ */ }
  const mi = head.indexOf('หมู่ที่'); const hi = head.indexOf('บ้านเลขที่');
  const groups = new Map();
  rows.forEach((r) => { const k = mi >= 0 ? String(r[mi] ?? '').trim() : ''; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(r); });
  const keys = [...groups.keys()].sort((a, b) => num(a) - num(b));
  keys.forEach((k) => groups.get(k).sort((a, b) => (hi >= 0 ? byHouse(a[hi], b[hi]) : 0)));
  const vLabel = (k) => (k ? `หมู่ที่ ${k}${vnames[k] ? ` บ้าน${vnames[k]}` : ''}` : 'ไม่ระบุหมู่');
  const colg = widths ? `<colgroup>${widths.map((x) => `<col style="width:${x}%">`).join('')}</colgroup>` : '';
  const thead = `<thead><tr><th>ที่</th>${head.map((h) => `<th>${escH(h)}</th>`).join('')}</tr></thead>`;
  const tbl = (list) => `<table>${colg}${thead}<tbody>${list.map((r, i) => `<tr><td class="c">${i + 1}</td>${r.map((c, j) => `<td class="${j === hi || j === mi ? 'c b' : ''}${String(c).includes('☐') ? ' ck' : ''}">${escH(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  const sections = keys.map((k) => { const g = groups.get(k); return `<section class="pg"><div class="hd">${logo ? `<img src="${escH(logo)}" alt="">` : ''}<div><h2>${escH(title)}</h2><p><b>${escH(vLabel(k))}</b> · จำนวน ${g.length} ราย</p></div></div>${tbl(g)}<div class="ft">พิมพ์จากระบบ รพ.สต.บ้านหนองสนม · เลขบัตรแสดงแบบปิดบัง · ใช้เฉพาะงานคัดกรองสุขภาพ</div></section>`; }).join('');
  const sumRows = keys.map((k, i) => `<tr><td class="c">${i + 1}</td><td class="c b">${escH(k || '-')}</td><td>${escH(vnames[k] ? `บ้าน${vnames[k]}` : '')}</td><td class="c b">${groups.get(k).length}</td></tr>`).join('');
  const cover = `<section class="cover"><div class="cv-in">${logo ? `<img class="cv-logo" src="${escH(logo)}" alt="">` : ''}<div class="cv-t">ทะเบียน${kind === 'done' ? 'ผู้ที่คัดกรองแล้ว' : 'ผู้ที่ยังไม่ได้รับการคัดกรอง'}โรคไม่ติดต่อเรื้อรัง (NCD)</div><div class="cv-s">${kind === 'done' ? 'สรุปรายชื่อผู้ที่ได้รับการคัดกรอง' : 'สำหรับ อสม. ติดตามคัดกรองซ้ำ'}</div><div class="cv-o">รพ.สต.บ้านหนองสนม</div><p class="cv-sub">${escH(sub || '')}</p>
<table class="sum"><thead><tr><th style="width:10%">ที่</th><th style="width:16%">หมู่ที่</th><th>หมู่บ้าน</th><th style="width:22%">จำนวน (ราย)</th></tr></thead><tbody>${sumRows}<tr class="tot"><td colspan="3" class="c b">รวมทั้งหมด</td><td class="c b">${rows.length}</td></tr></tbody></table>
<p class="cv-n">${kind === 'done' ? '' : 'หมายเหตุ: ให้ อสม. ตรวจสอบรายชื่อ นัดหมายและพาไปรับการคัดกรอง แล้วแจ้งผลกลับที่ รพ.สต.'}</p></div></section>`;
  w.document.write(`<!doctype html><html lang="th"><head><meta charset="utf-8"><title>${escH(title)}</title><style>
@page{size:A4 landscape;margin:10mm}
*{box-sizing:border-box}body{margin:0;font-family:'Sarabun','Noto Sans Thai',Tahoma,sans-serif;color:#111;font-size:16px}
.pg{page-break-after:always}.pg:last-child{page-break-after:auto}
.hd{display:flex;align-items:center;gap:12px;margin-bottom:8px}.hd img{height:50px}.hd h2{margin:0;font-size:21px}.hd p{margin:2px 0 0;color:#222;font-size:18px}
table{width:100%;border-collapse:collapse;table-layout:fixed}th,td{border:1.2px solid #333;padding:6px 7px;vertical-align:middle;overflow-wrap:anywhere;line-height:1.25}
td{font-size:17px;height:10mm}th{background:#dfe9f3;font-size:16px}thead{display:table-header-group}tr{page-break-inside:avoid}.c{text-align:center}.b{font-weight:700}tbody td:first-child{white-space:nowrap;padding-left:2px;padding-right:2px}td.ck{font-size:14px;white-space:pre-line;line-height:1.3}
.ft{margin-top:6px;font-size:12px;color:#555}
.cover{page-break-after:always;height:185mm;display:flex;align-items:center;justify-content:center;text-align:center}
.cv-in{width:100%}.cv-logo{height:90px;margin-bottom:6px}.cv-t{font-size:30px;font-weight:800;line-height:1.3;color:#14365d}.cv-s{font-size:22px;margin-top:4px}.cv-o{font-size:24px;font-weight:700;margin-top:6px}.cv-sub{font-size:16px;color:#333;margin:6px 0 12px}
.sum{width:70%;margin:0 auto}.sum td,.sum th{font-size:19px;height:auto;padding:6px 8px}.sum .tot td{background:#f1f5f9}.cv-n{font-size:15px;color:#444;margin-top:12px}
</style></head><body>${cover}${sections || '<p class="c">ไม่มีรายการ</p>'}
<script>window.onload=function(){setTimeout(function(){window.print()},400)}<\/script></body></html>`);
  w.document.close();
}
