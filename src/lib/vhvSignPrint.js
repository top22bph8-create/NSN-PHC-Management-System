// พิมพ์ "ทะเบียนลงชื่อปฏิบัติงาน อสม." — ปกรายงาน + แผ่นลงชื่อ A4
// ขนาดตัวอักษรคำนวณอัตโนมัติ: หัวเรื่อง/ชื่อกิจกรรม/ชื่อ-สกุลย่อให้พอดีกรอบ (สคริปต์ fit ในหน้าพิมพ์), ความสูงแถวคำนวณจากจำนวนรายชื่อให้เต็มหน้าพอดี
import { escH } from './surveyPrint';

const MS = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
const ML = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
const DW = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์'];
const pr = (s) => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, m - 1, d); };
const iso = (dt) => `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
const long = (s) => { const d = pr(s); return `${d.getDate()} ${ML[d.getMonth()]} ${d.getFullYear() + 543}`; };
const short = (s) => { const d = pr(s); return `${d.getDate()} ${MS[d.getMonth()]} ${String(d.getFullYear() + 543).slice(2)}`; };

export const MAX_DAYS = 31;
export function daysOf(a, b) {
  if (!a) return [];
  const end = b && b >= a ? b : a; const out = []; const d = pr(a);
  while (iso(d) <= end && out.length < MAX_DAYS) { out.push(iso(d)); d.setDate(d.getDate() + 1); }
  return out;
}
export const dateRangeText = (a, b) => (!a ? '' : !b || b === a ? long(a) : `${long(a)} ถึง ${long(b)}`);
const timeText = (a, b) => (a && b ? `เวลา ${a} – ${b} น.` : a ? `เวลา ${a} น.` : '');

// sheet: { title, place, orgName, dateStart, dateEnd, timeStart, timeEnd, note, approver, logos:[dataUrl], names:[{name,moo}], blankRows }
export function openVhvSignPrint(sheet) {
  const w = window.open('', '_blank');
  if (!w) { window.alert('เบราว์เซอร์บล็อกหน้าต่างใหม่ — กรุณาอนุญาตป๊อปอัปสำหรับเว็บนี้แล้วลองอีกครั้ง'); return; }
  const days = daysOf(sheet.dateStart, sheet.dateEnd);
  // เติมชื่อหมู่บ้าน/หมู่ที่ต่อท้ายสถานที่ให้อัตโนมัติ เมื่อเลือกหมู่บ้าน เช่น "ด่านชุมชนบ้าน" -> "ด่านชุมชนบ้านหนองสนม หมู่ที่ 6"
  const placeFor = (moo) => {
    const pl = String(sheet.place || '').trim(); const k = String(moo || '').trim();
    if (!k || !/^\d+$/.test(k)) return pl;
    const vn = sheet.vnames?.[k];
    if (!pl) return `${vn ? `บ้าน${vn} ` : ''}หมู่ที่ ${k}`; // ไม่ได้พิมพ์สถานที่ = ใช้ชื่อหมู่บ้านที่เลือกเป็นสถานที่
    let out = pl;
    if (vn && /บ้าน\s*$/.test(out)) out += vn;
    if (!/หมู่/.test(out)) out += ` หมู่ที่ ${k}`;
    return out;
  };
  const coverPlace = placeFor(/^\d+$/.test(String(sheet.scope || '')) ? sheet.scope : '');
  const blanks = Math.max(0, Number(sheet.blankRows || 0));
  const mk = (list) => { const l = [...list]; for (let i = 0; i < blanks; i += 1) l.push({ name: '', moo: '', pad: true }); return l; };
  const names = sheet.names || [];
  let groups;
  if (sheet.split && names.length) {
    const ks = [...new Set(names.map((x) => String(x.moo || '')))].sort((x, y) => (parseInt(x, 10) || 999) - (parseInt(y, 10) || 999));
    groups = ks.map((k) => ({ moo: k, label: k ? `หมู่ที่ ${k}${sheet.vnames?.[k] ? ` บ้าน${sheet.vnames[k]}` : ''}` : 'ไม่ระบุหมู่', list: mk(names.filter((x) => String(x.moo || '') === k)) }));
  } else groups = [{ moo: /^\d+$/.test(String(sheet.scope || '')) ? String(sheet.scope) : '', label: '', list: mk(names) }];
  const nDays = Math.max(1, days.length);
  const land = nDays > 3; // 1–3 วัน = แนวตั้ง, มากกว่านั้น = แนวนอน (แบ่งชุดละ ≤ 7 วัน)
  const sub = sheet.subCol !== false; // ช่องผู้ปฏิบัติงานแทน อสม. ตัวจริง
  const CH = land ? 7 : 3;
  const chunks = []; for (let i = 0; i < nDays; i += CH) chunks.push(days.slice(i, i + CH));
  if (!chunks.length) chunks.push([]);
  // พื้นที่ใช้งานจริงของหน้า A4 (มม.) หักขอบ 10 มม.
  const PW = land ? 277 : 190; const PH = land ? 190 : 277;
  const headH = land ? 34 : 40; const footH = sheet.approver ? 22 : 8; const thH = 18;
  const avail = PH - headH - footH - thH - (sub ? 7 : 0); // เผื่อแถวหัวข้อ "ผู้ปฏิบัติงานแทน" 7 มม.
  const perPageMax = Math.floor(avail / 10); // แถวต่ำสุด 10 มม. เขียนชื่อลายมือได้สบาย
  groups.forEach((g) => {
    const n = Math.max(1, g.list.length);
    const pc = Math.max(1, Math.ceil(n / perPageMax)); const pp = Math.ceil(n / pc);
    g.perPage = pp; g.rowH = Math.max(10, Math.min(15, Math.floor((avail / pp) * 10) / 10));
    const cap = Math.max(pp, Math.floor(avail / g.rowH + 1e-6)); // จำนวนแถวที่เต็มหน้าพอดี
    g.perPage = cap;
    const target = Math.ceil(Math.max(1, g.list.length) / cap) * cap; // เติมแถวว่างต่อจากชื่อคนสุดท้ายจนเต็มหน้า (ไว้เขียนผู้ปฏิบัติงานแทน/เพิ่มเติม)
    while (g.list.length < target) g.list.push({ name: '', moo: '', pad: true });
    g.pages = []; for (let i = 0; i < g.list.length; i += cap) g.pages.push(g.list.slice(i, i + cap));
  });
  const pagesAll = groups.reduce((t, g) => t + g.pages.length, 0);
  const logos = (sheet.logos || []).filter(Boolean);
  const logoTag = (h) => logos.map((l) => `<img src="${escH(l)}" style="height:${h}mm" alt="">`).join('');
  const org = sheet.orgName || 'รพ.สต.บ้านหนองสนม';
  const when = [dateRangeText(sheet.dateStart, sheet.dateEnd), timeText(sheet.timeStart, sheet.timeEnd)].filter(Boolean).join('  ·  ');
  const total = chunks.length * pagesAll;
  let pg = 0;
  const cover = `<section class="cover"><div class="cv"><div class="lg">${logoTag(land ? 28 : 34)}</div>
<div class="org"><span data-fit="1" data-max="${land ? 30 : 34}" data-min="14">${escH(org)}</span></div>
<div class="kind">ทะเบียนลงชื่อปฏิบัติงาน อาสาสมัครสาธารณสุขประจำหมู่บ้าน (อสม.)</div>
<div class="ttl" style="height:${land ? 62 : 82}mm"><div data-fitbox="1" data-max="${land ? 54 : 60}" data-min="20">${escH(sheet.title || 'กิจกรรม')}</div></div>
${coverPlace ? `<div class="pl"><span data-fit="1" data-max="26" data-min="13">สถานที่: ${escH(coverPlace)}</span></div>` : ''}
<div class="dt"><span data-fit="1" data-max="${land ? 28 : 26}" data-min="13">${escH(dateRangeText(sheet.dateStart, sheet.dateEnd))}</span></div>
<div class="tm">${escH(timeText(sheet.timeStart, sheet.timeEnd))}</div>
<div class="cnt">จำนวนผู้ปฏิบัติงานที่ระบุชื่อ ${(sheet.names || []).length} คน · ${nDays} วัน · ${total} แผ่นลงชื่อ</div>
${sheet.note ? `<div class="nt">${escH(sheet.note)}</div>` : ''}
</div></section>`;
  const sheets = chunks.map((cd) => groups.map((g) => g.pages.map((rows, pi) => {
    const rowH = g.rowH;
    pg += 1; const c0 = pg;
    const cols = cd.length ? cd : [null]; const nameW = land ? 30 : 38; const mooW = land ? 6 : 8; const noW = 5; const sigW = (100 - nameW - mooW - noW) / cols.length;
    const th = `<tr class="t1"><th rowspan="2" style="width:${noW}%">ที่</th><th rowspan="2" style="width:${nameW}%">ชื่อ - สกุล</th><th rowspan="2" style="width:${mooW}%">หมู่ที่</th><th colspan="${cols.length}">ลายมือชื่อ</th></tr><tr class="t2">${cols.map((d) => `<th style="width:${sigW}%">${d ? `<span class="dd" data-fit="1" data-max="16" data-min="9">${escH(short(d))}</span><small>${DW[pr(d).getDay()]}${sheet.timeStart && cd.length <= 3 ? ` · ${escH(sheet.timeStart)}–${escH(sheet.timeEnd || '')}` : ''}</small>` : ''}</th>`).join('')}</tr>`;
    const startNo = pi * g.perPage;
    const body = rows.map((p, i) => `${sub && p.pad && (i === 0 || !rows[i - 1].pad) ? `<tr class="dv" style="height:7mm"><td colspan="${3 + cols.length}">ผู้ปฏิบัติงานแทน / ผู้ร่วมปฏิบัติงานเพิ่มเติม (เขียนชื่อ-สกุล และหมู่ที่)</td></tr>` : ''}<tr style="height:${rowH}mm"><td class="c">${startNo + i + 1}</td><td class="nm"><div class="nmb" data-fitbox="1" data-pad="3" data-max="${Math.min(26, Math.round(rowH * 1.9))}" data-min="12">${escH(p.name)}</div></td><td class="c">${escH(p.moo)}</td>${cols.map(() => '<td></td>').join('')}</tr>`).join('');
    const last = pi === g.pages.length - 1;
    return `<section class="pg"><div class="hd" style="height:${headH}mm"><div class="hl">${logoTag(land ? 15 : 17)}</div><div class="hc"><div class="h1"><div data-fitbox="1" data-pad="2" data-max="${land ? 24 : 22}" data-min="11">${escH(sheet.title || 'กิจกรรม')}</div></div><div class="h2"><span data-fit="1" data-max="16" data-min="10">${g.label ? `<b>${escH(g.label)}</b> · ` : ''}${escH(org)}${(sheet.place || !g.label) && placeFor(g.moo) ? ` · ${escH(placeFor(g.moo))}` : ''}</span></div><div class="h2"><span data-fit="1" data-max="16" data-min="10">${escH(when)}</span></div></div><div class="hr">แผ่นที่ ${c0}/${total}</div></div>
<table><thead>${th}</thead><tbody>${body}</tbody></table>
${last && sheet.approver ? `<div class="ap"><div>ลงชื่อ ................................................ ผู้ตรวจสอบ/รับรองการปฏิบัติงาน</div><div>( ${escH(sheet.approver)} )</div></div>` : ''}</section>`;
  }).join('')).join('')).join('');
  w.document.write(`<!doctype html><html lang="th"><head><meta charset="utf-8"><title>${escH(sheet.title || 'ทะเบียนลงชื่อ อสม.')}</title><style>
@page{size:A4 ${land ? 'landscape' : 'portrait'};margin:10mm}
*{box-sizing:border-box}html,body{margin:0}[data-fit]{display:inline-block;white-space:nowrap}body{font-family:'Sarabun','Noto Sans Thai',Tahoma,sans-serif;color:#111}
.cover{page-break-after:always;height:${PH}mm;width:${PW}mm}.cv{height:100%;border:3px double #14365d;border-radius:6mm;padding:${land ? 8 : 12}mm 10mm;text-align:center;display:flex;flex-direction:column;justify-content:center}
.lg{display:flex;justify-content:center;gap:10mm;margin-bottom:5mm;min-height:${land ? 10 : 14}mm}.org{font-weight:800;color:#14365d;white-space:nowrap;overflow:hidden}.kind{font-size:${land ? 17 : 18}px;margin:3mm 0 4mm}
.ttl{display:flex;align-items:center;justify-content:center;border-top:1.5px solid #14365d;border-bottom:1.5px solid #14365d;padding:3mm 4mm;overflow:hidden}.ttl div{font-weight:800;line-height:1.25;width:100%;max-height:100%;overflow:hidden;color:#0f2a4a}
.pl,.dt{margin-top:5mm;white-space:nowrap;overflow:hidden;font-weight:700}.tm{margin-top:2mm;font-size:22px;font-weight:700}.cnt{margin-top:8mm;font-size:16px;color:#444}.nt{margin-top:4mm;font-size:17px;white-space:pre-line}
.pg{page-break-after:always;width:${PW}mm}.pg:last-child{page-break-after:auto}
.hd{display:flex;align-items:center;gap:4mm;border-bottom:2px solid #14365d;margin-bottom:2mm;padding-bottom:1mm}.hl{display:flex;gap:3mm}.hc{flex:1;min-width:0}.hr{font-size:15px;color:#333;white-space:nowrap}
.h1{font-weight:800;color:#0f2a4a;height:${land ? 11 : 13}mm;overflow:hidden;display:flex;align-items:center}.h1 div{line-height:1.15;width:100%}.nmb{line-height:1.15}.h2{white-space:nowrap;overflow:hidden;color:#222}
table{width:100%;border-collapse:collapse;table-layout:fixed}th,td{border:1.2px solid #333;padding:0 2mm;vertical-align:middle}
th{background:#dfe9f3;font-size:16px;line-height:1.1}.t1 th{height:7mm}.t2 th{height:11mm;padding:0 1mm}.dv td{background:#eef2f7;font-size:14px;font-weight:700;text-align:center;color:#334}th small{display:block;font-weight:400;font-size:12px}th .ls{font-size:13px}th .dd{font-weight:700;display:inline-block;white-space:nowrap}
td.nm{overflow:hidden}.c{text-align:center;font-size:17px}
.ap{margin-top:8mm;text-align:right;font-size:17px;line-height:1.9}
</style></head><body>${cover}${sheets}
<script>
function fitOne(el){var max=+el.dataset.max||24,min=+el.dataset.min||10,p=el.parentElement,cs=getComputedStyle(p);var wmax=p.clientWidth-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight)-2;for(var s=max;s>=min;s--){el.style.fontSize=s+'px';if(el.scrollWidth<=wmax)break}}
function fitBox(el){var max=+el.dataset.max||48,min=+el.dataset.min||16,p=el.parentElement;var hmax=p.clientHeight-(+el.dataset.pad||8);for(var s=max;s>=min;s--){el.style.fontSize=s+'px';if(el.scrollHeight<=hmax)break}}
function run(){var a=document.querySelectorAll('[data-fit]');for(var i=0;i<a.length;i++)fitOne(a[i]);var b=document.querySelectorAll('[data-fitbox]');for(var j=0;j<b.length;j++)fitBox(b[j]);var nm=document.querySelectorAll('.nmb'),mn=99;for(var k=0;k<nm.length;k++){mn=Math.min(mn,parseFloat(nm[k].style.fontSize)||99)}if(mn<99)for(var k2=0;k2<nm.length;k2++)nm[k2].style.fontSize=mn+'px';setTimeout(function(){window.print()},300)}
window.onload=function(){(document.fonts&&document.fonts.ready?document.fonts.ready:Promise.resolve()).then(run)}
<\/script></body></html>`);
  w.document.close();
}
