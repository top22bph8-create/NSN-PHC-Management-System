// รายงานผลการดำเนินงานโครงการสาวไทยแก้มแดง (ยาเม็ดเสริมธาตุเหล็กและโฟลิก) — ไม่มีกลุ่มเสี่ยง · พิมพ์/บันทึก PDF ขนาด A4 แนวตั้ง
// เกณฑ์ สปสช.: หญิงไทย 13–45 ปี ทุกสิทธิ · ยา 52 เม็ด/คน/ปี (สัปดาห์ละ 1 เม็ด) · ยืนยันตัวตน (Authen) · อัตราจ่าย 80 บาท/คน/ปี
import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Copy, FileSpreadsheet, FileText, Loader2, MapPinned, TriangleAlert } from 'lucide-react';
import { fmtDate, todayStr } from '../../lib/thai';
import { Modal } from '../../components/ui';
import { ironTargetStatus } from '../../lib/ncdPublic';
import { fyStartOf } from './NcdTools';
import { ORG_CSS, fyBEOf, orgBand } from '../../lib/formHeader';
import { openPrint } from './PrintForms';

export const IRON_RATE = 80; // บาท/คน/ปี (อัตราจ่ายตาม Fee Schedule — ตรวจประกาศ สปสช. ปีล่าสุดก่อนใช้เบิกจริง)
export const IRON_TABLETS = 52; // เม็ด/คน/ปี
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const authenTxt = (r) => (r.authen?.status === 'opened' ? 'เปิดสิทธิ์แล้ว' : r.authen?.status === 'requested' ? 'รอเปิดสิทธิ์' : r.authen?.status === 'cancelled' ? 'ยกเลิก' : 'ไม่ได้ขอ');
const jhTxt = (r) => (r.jhcis === 'done' ? 'นำเข้าแล้ว' : r.jhcis === 'queued' ? 'อยู่ในคิว' : r.jhcis === 'error' ? 'ผิดพลาด' : 'รอนำเข้า');
const ageOf = (b) => { const x = String(b || '').split('-').map(Number); if (!x[0]) return ''; const n = new Date(); let a = n.getFullYear() - x[0]; if (n.getMonth() + 1 < x[1] || (n.getMonth() + 1 === x[1] && n.getDate() < x[2])) a -= 1; return a; };
const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);

// เงื่อนไขที่ยังขาดก่อนเบิก สปสช. (ไม่ใช่การแบ่งกลุ่มเสี่ยง)
export function missingOf(r) {
  const m = [];
  if (!(r.age >= 13 && r.age <= 45)) m.push('อายุนอกช่วง 13–45 ปี');
  if (r.authen?.status !== 'opened') m.push('ยังไม่ได้เปิดสิทธิ์ (Authen)');
  if (Number(r.ferrousQty) !== IRON_TABLETS || Number(r.folicQty) !== IRON_TABLETS) m.push('จำนวนยาไม่ครบ 52 เม็ด/ปี');
  if (r.jhcis !== 'done') m.push('ยังไม่บันทึกใน JHCIS');
  return m;
}

export default function IronReport({ rows, villages, onClose, initDay = false }) {
  const [from, setFrom] = useState(initDay ? todayStr() : fyStartOf()); const [to, setTo] = useState(initDay ? todayStr() : ''); const [msg, setMsg] = useState(''); const [xbusy, setXbusy] = useState(false);
  const [tg, setTg] = useState(null); const [tgErr, setTgErr] = useState(''); const [view, setView] = useState('recv');
  const vname = (no) => (villages || []).find((v) => String(v.no) === String(no))?.name || '';

  // รายชื่อเป้าหมายรายหมู่ (ทั้งปีงบ) จากทะเบียน JHCIS → ใช้หา "คงเหลือยังไม่ได้รับยา"
  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const head = await ironTargetStatus({}); const nos = Object.keys(head?.villages || {}).sort((a, b) => Number(a) - Number(b)); const out = {};
        await Promise.all(nos.map(async (v) => { const r = await ironTargetStatus({ v }); out[v] = r?.people || []; }));
        if (live) setTg({ nos, people: out, asOf: head?.asOf || '' });
      } catch (e) { if (live) { setTg({ nos: [], people: {}, asOf: '' }); setTgErr(e.message || 'โหลดรายชื่อเป้าหมายไม่สำเร็จ'); } }
    })();
    return () => { live = false; };
  }, []);

  const data = useMemo(() => rows.filter((r) => (!from || r.screenDate >= from) && (!to || r.screenDate <= to)), [rows, from, to]);
  const byVil = useMemo(() => {
    const m = {}; data.forEach((r) => { (m[String(r.villageNo || '-')] ||= []).push(r); });
    Object.values(m).forEach((l) => l.sort((a, b) => String(a.name).localeCompare(String(b.name), 'th')));
    return m;
  }, [data]);
  const allNos = useMemo(() => [...new Set([...(tg?.nos || []), ...Object.keys(byVil)])].sort((a, b) => (a === '-') - (b === '-') || Number(a) - Number(b)), [tg, byVil]);
  const personsOf = (l) => new Set((l || []).map((r) => r.cid || r.id)).size;
  const total = data.length; const persons = personsOf(data);
  const ready = data.filter((r) => !missingOf(r).length); const readyPersons = personsOf(ready);
  const tablets = persons * IRON_TABLETS;
  const remain = (no) => (tg?.people?.[no] || []).filter((p) => !p.status);
  const targetOf = (no) => (tg?.people?.[no] || []).length;
  const remainAll = allNos.reduce((a, no) => a + remain(no).length, 0); const targetAll = allNos.reduce((a, no) => a + targetOf(no), 0);
  const gotAll = targetAll - remainAll;
  const cnt = (fn) => data.filter(fn).length;
  const jh = { done: cnt((r) => r.jhcis === 'done'), queued: cnt((r) => r.jhcis === 'queued'), error: cnt((r) => r.jhcis === 'error') }; jh.wait = total - jh.done - jh.queued - jh.error;
  const au = { opened: cnt((r) => r.authen?.status === 'opened'), requested: cnt((r) => r.authen?.status === 'requested'), cancelled: cnt((r) => r.authen?.status === 'cancelled') }; au.none = total - au.opened - au.requested - au.cancelled;
  const asm = cnt((r) => r.source === 'asm');
  const rng = `${from ? fmtDate(from) : 'เริ่มต้น'} – ${to ? fmtDate(to) : 'ปัจจุบัน'}`;
  const fy = fyBEOf(from || todayStr()) || '2570';
  const dupCid = useMemo(() => { const c = {}; data.forEach((r) => { if (r.cid) c[r.cid] = (c[r.cid] || 0) + 1; }); return Object.values(c).filter((n) => n > 1).length; }, [data]);

  const text = () => `รายงานผลการดำเนินงานโครงการหญิงไทยแก้มแดง ปีงบประมาณ ${fy} (${rng})\nเป้าหมาย ${targetAll} คน · ได้รับยาแล้ว ${gotAll} คน (${pct(gotAll, targetAll)}%) · คงเหลือ ${remainAll} คน\nให้บริการในช่วงรายงาน ${total} ราย (${persons} คน) ยา ${tablets.toLocaleString('th-TH')} เม็ด · นำเข้า JHCIS แล้ว ${jh.done} · เปิดสิทธิ์ Authen แล้ว ${au.opened}\n` + allNos.map((no) => `หมู่ ${no} ${vname(no)}: เป้าหมาย ${targetOf(no)} · ได้รับยา ${targetOf(no) - remain(no).length} · คงเหลือ ${remain(no).length}`).join('\n');
  const copy = async () => { try { await navigator.clipboard.writeText(text()); setMsg('คัดลอกรายงานแล้ว'); } catch { setMsg('คัดลอกไม่ได้'); } };

  // พิมพ์/บันทึก PDF — A4 แนวตั้ง (ในหน้าต่างพิมพ์เลือก "บันทึกเป็น PDF")
  const print = () => {
    const w = window.open('', '_blank'); if (!w) { setMsg('เบราว์เซอร์บล็อกหน้าต่างพิมพ์ กรุณาอนุญาตป๊อปอัป'); return; }
    const sum = `<table><tr><th>หมู่บ้าน</th><th>เป้าหมาย (คน)</th><th>ได้รับยาแล้ว (คน)</th><th>คงเหลือ (คน)</th><th>ร้อยละ</th><th>ให้บริการในช่วงนี้ (ราย)</th><th>ยา (เม็ด)</th></tr>${allNos.map((no) => { const t = targetOf(no); const rm = remain(no).length; const l = byVil[no] || []; return `<tr><td class="l">หมู่ ${esc(no)} ${esc(vname(no))}</td><td>${t}</td><td>${t - rm}</td><td>${rm}</td><td>${pct(t - rm, t)}%</td><td>${personsOf(l)}</td><td>${(personsOf(l) * IRON_TABLETS).toLocaleString('th-TH')}</td></tr>`; }).join('')}<tr class="t"><td class="l">รวม</td><td>${targetAll}</td><td>${gotAll}</td><td>${remainAll}</td><td>${pct(gotAll, targetAll)}%</td><td>${persons}</td><td>${tablets.toLocaleString('th-TH')}</td></tr></table>`;
    const res = `<table class="s"><tr><th colspan="4">ผลการนำเข้า JHCIS (ผู้รับบริการ ${total} ราย)</th><th colspan="4">ผลการเปิดสิทธิ์ Authen</th></tr><tr><td>นำเข้าแล้ว</td><td>อยู่ในคิว</td><td>รอนำเข้า</td><td>ผิดพลาด</td><td>เปิดสิทธิ์แล้ว</td><td>รอเปิด</td><td>ไม่ได้ขอ</td><td>ยกเลิก</td></tr><tr class="b"><td>${jh.done}</td><td>${jh.queued}</td><td>${jh.wait}</td><td>${jh.error}</td><td>${au.opened}</td><td>${au.requested}</td><td>${au.none}</td><td>${au.cancelled}</td></tr></table>`;
    const recv = allNos.filter((no) => (byVil[no] || []).length).map((no) => { const l = byVil[no]; return `<h3>หมู่ ${esc(no)} ${esc(vname(no))} <span>(${l.length} ราย)</span></h3><table><tr><th>ที่</th><th>ชื่อ-สกุล</th><th>อายุ</th><th>วันที่รับยา</th><th>ยา (เม็ด)</th><th>Authen</th><th>JHCIS</th></tr>${l.map((r, i) => `<tr><td>${i + 1}</td><td class="l">${esc(r.name)}</td><td>${esc(r.age)}</td><td>${esc(fmtDate(r.screenDate))}</td><td>${IRON_TABLETS}</td><td>${esc(authenTxt(r))}</td><td>${esc(jhTxt(r))}</td></tr>`).join('')}</table>`; }).join('') || '<p>ไม่มีผู้รับบริการในช่วงนี้</p>';
    const rem = allNos.filter((no) => remain(no).length).map((no) => { const l = remain(no); return `<h3>หมู่ ${esc(no)} ${esc(vname(no))} <span>(คงเหลือ ${l.length} คน)</span></h3><table><tr><th>ที่</th><th>ชื่อ-สกุล</th><th>อายุ</th><th>บ้านเลขที่</th><th>เลขบัตร (ปิดบัง)</th><th>หมายเหตุ</th></tr>${l.map((p, i) => `<tr><td>${i + 1}</td><td class="l">${esc(p.name)}</td><td>${esc(ageOf(p.birth))}</td><td>${esc(p.hno || '-')}</td><td>${esc(p.mask || '-')}</td><td></td></tr>`).join('')}</table>`; }).join('') || '<p>ไม่มีรายชื่อคงเหลือ (หรือยังโหลดรายชื่อเป้าหมายไม่ได้)</p>';
    w.document.write(`<!doctype html><html lang="th"><head><meta charset="utf-8"><title>รายงานผลการดำเนินงานโครงการหญิงไทยแก้มแดง</title><style>${ORG_CSS}@page{size:A4 portrait;margin:12mm}*{box-sizing:border-box}body{font-family:'TH Sarabun New','Sarabun','Noto Sans Thai',sans-serif;margin:0;font-size:12pt;color:#000}h1{font-size:16pt;margin:4px 0 0;text-align:center}.sub{text-align:center;font-size:11pt;margin-bottom:6px}h2{font-size:13pt;margin:10px 0 3px;border-bottom:1.5px solid #000}h3{font-size:12pt;margin:8px 0 2px}h3 span{font-weight:normal;font-size:10.5pt}table{border-collapse:collapse;width:100%;margin:2px 0 4px;page-break-inside:auto}tr{page-break-inside:avoid}th,td{border:1px solid #444;padding:2px 5px;text-align:center;font-size:10.5pt}th{background:#eee}td.l{text-align:left}tr.t td{font-weight:bold;background:#f4f4f4}.s th{font-size:10.5pt}tr.b td{font-weight:bold;font-size:12pt}.note{font-size:10pt;margin-top:4px}.sig{margin-top:22px;display:flex;justify-content:flex-end;font-size:11pt}.sig div{text-align:center;width:240px}</style></head><body>${orgBand(fy)}<h1>รายงานผลการดำเนินงานโครงการ “หญิงไทยแก้มแดง” ปีงบประมาณ ${esc(fy)}</h1><div class="sub">การให้บริการยาเม็ดเสริมธาตุเหล็กและโฟลิก (${IRON_TABLETS} เม็ด/คน/ปี) · ช่วงรายงาน ${esc(rng)} · พิมพ์เมื่อ ${esc(fmtDate(todayStr()))}</div><h2>1. สรุปผลการดำเนินงานรายหมู่บ้าน</h2>${sum}<h2>2. ผลการนำเข้า JHCIS และการเปิดสิทธิ์ Authen</h2>${res}<h2>3. รายชื่อผู้ได้รับยา (ช่วง ${esc(rng)})</h2>${recv}<h2>4. รายชื่อคงเหลือ ยังไม่ได้รับยา</h2>${rem}<div class="note">หมายเหตุ: เกณฑ์ สปสช. หญิงไทยอายุ 13–45 ปี ทุกสิทธิ ยา ${IRON_TABLETS} เม็ด/คน/ปี (สัปดาห์ละ 1 เม็ด) ยืนยันตัวตน (Authen) เบิกผ่าน e-Claim รายเดือน อัตราจ่าย ${IRON_RATE} บาท/คน/ปี · เป้าหมายจากทะเบียน JHCIS${tg?.asOf ? ` ณ ${esc(tg.asOf)}` : ''}</div><div class="sig"><div>ลงชื่อ ................................................<br>(................................................)<br>ผู้รายงาน</div></div><script>window.onload=function(){setTimeout(function(){window.print()},500)}<\/script></body></html>`);
    w.document.close();
  };

  // รายงานผู้ได้รับยา (เฉพาะรายชื่อ) — ประจำวัน หรือ ทั้งหมดที่เคยรับยาในปีงบประมาณ · A4 แนวตั้ง
  const printRecipients = (daily) => {
    const f = daily ? todayStr() : fyStartOf(); const t = daily ? todayStr() : '';
    const list = rows.filter((r) => r.screenDate >= f && (!t || r.screenDate <= t));
    const w = window.open('', '_blank'); if (!w) { setMsg('เบราว์เซอร์บล็อกหน้าต่างพิมพ์ กรุณาอนุญาตป๊อปอัป'); return; }
    const m = {}; list.forEach((r) => { (m[String(r.villageNo || '-')] ||= []).push(r); });
    const nos = Object.keys(m).sort((a, b) => (a === '-') - (b === '-') || Number(a) - Number(b));
    nos.forEach((no) => m[no].sort((a, b) => String(a.screenDate).localeCompare(String(b.screenDate)) || String(a.name).localeCompare(String(b.name), 'th')));
    const fyb = fyBEOf(f) || '2570'; const n = personsOf(list);
    const title = daily ? `รายงานผู้ได้รับยาประจำวันที่ ${fmtDate(todayStr())}` : `รายงานผู้ได้รับยาทั้งหมด ปีงบประมาณ ${fyb} (ตั้งแต่ ${fmtDate(f)} ถึงปัจจุบัน)`;
    const body = nos.map((no) => `<h3>หมู่ ${esc(no)} ${esc(vname(no))} <span>(${m[no].length} ราย)</span></h3><table><tr><th style="width:24px">ที่</th><th>ชื่อ-สกุล</th><th style="width:34px">อายุ</th><th style="width:52px">บ้านเลขที่</th><th style="width:64px">วันที่รับยา</th><th style="width:40px">ยา (เม็ด)</th><th style="width:70px">Authen</th><th style="width:64px">JHCIS</th></tr>${m[no].map((r, i) => `<tr><td>${i + 1}</td><td class="l">${esc(r.name)}</td><td>${esc(r.age)}</td><td>${esc(r.houseNo || '')}</td><td>${esc(fmtDate(r.screenDate))}</td><td>${IRON_TABLETS}</td><td>${esc(authenTxt(r))}</td><td>${esc(jhTxt(r))}</td></tr>`).join('')}</table>`).join('') || '<p style="text-align:center">ไม่มีผู้ได้รับยาในช่วงนี้</p>';
    const vsum = nos.map((no) => `<tr><td class="l">หมู่ ${esc(no)} ${esc(vname(no))}</td><td>${personsOf(m[no])}</td><td>${personsOf(m[no]) * IRON_TABLETS}</td></tr>`).join('');
    w.document.write(`<!doctype html><html lang="th"><head><meta charset="utf-8"><title>${esc(title)}</title><style>${ORG_CSS}@page{size:A4 portrait;margin:12mm}*{box-sizing:border-box}body{font-family:'TH Sarabun New','Sarabun','Noto Sans Thai',sans-serif;margin:0;font-size:12pt;color:#000}h1{font-size:15pt;margin:4px 0 0;text-align:center}.sub{text-align:center;font-size:11pt;margin-bottom:6px}h3{font-size:12pt;margin:9px 0 2px}h3 span{font-weight:normal;font-size:10.5pt}table{border-collapse:collapse;width:100%;margin:2px 0 4px}tr{page-break-inside:avoid}th,td{border:1px solid #444;padding:2px 5px;text-align:center;font-size:10.5pt}th{background:#eee}td.l{text-align:left}.t td{font-weight:bold;background:#f4f4f4}.sig{margin-top:22px;display:flex;justify-content:flex-end;font-size:11pt}.sig div{text-align:center;width:240px}</style></head><body>${orgBand(fyb)}<h1>${esc(title)}</h1><div class="sub">โครงการหญิงไทยแก้มแดง · ยาเม็ดเสริมธาตุเหล็กและโฟลิก ${IRON_TABLETS} เม็ด/คน/ปี · รวม ${list.length} ราย (${n} คน) · พิมพ์เมื่อ ${esc(fmtDate(todayStr()))}</div>${nos.length ? `<table><tr><th>หมู่บ้าน</th><th>จำนวนคน</th><th>ยา (เม็ด)</th></tr>${vsum}<tr class="t"><td class="l">รวม</td><td>${n}</td><td>${n * IRON_TABLETS}</td></tr></table>` : ''}${body}<div class="sig"><div>ลงชื่อ ................................................<br>(................................................)<br>ผู้รายงาน</div></div><script>window.onload=function(){setTimeout(function(){window.print()},500)}<\/script></body></html>`);
    w.document.close();
  };

  // แบบคัดกรองที่กรอกข้อมูลแล้วของผู้ได้รับยา (ช่องลงชื่อ อสม. เว้นว่างไว้) — ประจำวัน/ทั้งหมดในปีงบประมาณ
  const printScreening = (daily) => {
    const f = daily ? todayStr() : fyStartOf(); const t = daily ? todayStr() : '';
    const list = rows.filter((r) => r.screenDate >= f && (!t || r.screenDate <= t)).sort((a, b) => Number(a.villageNo || 999) - Number(b.villageNo || 999) || String(a.name).localeCompare(String(b.name), 'th'));
    if (!list.length) { setMsg('ไม่มีผู้ได้รับยาในช่วงนี้'); return; }
    if (list.length > 300 && !window.confirm(`มี ${list.length} ราย จะพิมพ์ 300 รายแรกเท่านั้นต่อครั้ง ต้องการดำเนินการต่อหรือไม่?`)) return;
    if (!openPrint(list.slice(0, 300).map((r) => ({ key: 'iron', data: { ...r, screenedBy: '' } })))) setMsg('เบราว์เซอร์บล็อกหน้าต่างพิมพ์ กรุณาอนุญาตป๊อปอัป');
    else setMsg(`เปิดแบบคัดกรองผู้ได้รับยา ${Math.min(300, list.length)} ราย (ไม่ใส่ชื่อ อสม.)`);
  };

  const exportExcel = async () => {
    setXbusy(true); setMsg('กำลังสร้างไฟล์ Excel…');
    try {
      const pidOf = new Map(); Object.values(tg?.people || {}).forEach((l) => l.forEach((p) => { if (p.cid) pidOf.set(String(p.cid), String(p.id)); }));
      const sorted = [...data].sort((a, b) => Number(a.villageNo || 999) - Number(b.villageNo || 999) || String(a.name).localeCompare(String(b.name), 'th'));
      const mk = (r, i) => { const pid = pidOf.get(String(r.cid)) || ''; const mi = missingOf(r);
        return { ที่: i + 1, หมู่: r.villageNo || '', ชื่อบ้าน: vname(r.villageNo), 'ชื่อ-สกุล': r.name, 'เลขบัตรประชาชน 13 หลัก': String(r.cid || ''), บ้านเลขที่: r.houseNo || '', PID: pid, HN: pid, อายุ: r.age, วันที่ให้บริการ: r.screenDate, 'ยา (เม็ด)': IRON_TABLETS, Authen: authenTxt(r), JHCIS: jhTxt(r), 'เงื่อนไข สปสช.': mi.length ? `ขาด: ${mi.join(', ')}` : 'ครบเงื่อนไข พร้อมเบิก' }; };
      const XLSX = await import('xlsx'); const wb = XLSX.utils.book_new();
      const add = (name, rowsx) => { const ws = XLSX.utils.json_to_sheet(rowsx.length ? rowsx : [{ ข้อมูล: 'ไม่มีรายการ' }]); ws['!cols'] = Object.keys(rowsx[0] || { x: 1 }).map((k) => ({ wch: k.startsWith('เงื่อนไข') ? 50 : k === 'ชื่อ-สกุล' ? 26 : k.startsWith('เลขบัตร') ? 18 : 14 })); XLSX.utils.book_append_sheet(wb, ws, name.slice(0, 31)); };
      add('สรุป', [...allNos.map((no) => { const t = targetOf(no); const rm = remain(no).length; const l = byVil[no] || []; return { หมู่: no, ชื่อบ้าน: vname(no), 'เป้าหมาย (คน)': t, 'ได้รับยาแล้ว (คน)': t - rm, 'คงเหลือ (คน)': rm, 'ร้อยละ': pct(t - rm, t), 'ให้บริการในช่วงนี้ (ราย)': personsOf(l), 'ยา (เม็ด)': personsOf(l) * IRON_TABLETS, 'นำเข้า JHCIS แล้ว': l.filter((r) => r.jhcis === 'done').length, 'เปิดสิทธิ์ Authen แล้ว': l.filter((r) => r.authen?.status === 'opened').length }; }),
        { หมู่: 'รวม', ชื่อบ้าน: '', 'เป้าหมาย (คน)': targetAll, 'ได้รับยาแล้ว (คน)': gotAll, 'คงเหลือ (คน)': remainAll, ร้อยละ: pct(gotAll, targetAll), 'ให้บริการในช่วงนี้ (ราย)': persons, 'ยา (เม็ด)': tablets, 'นำเข้า JHCIS แล้ว': jh.done, 'เปิดสิทธิ์ Authen แล้ว': au.opened }]);
      add('ผู้ได้รับยา', sorted.map(mk));
      add('คงเหลือยังไม่ได้รับยา', allNos.flatMap((no) => remain(no).map((p) => ({ หมู่: no, ชื่อบ้าน: vname(no), 'ชื่อ-สกุล': p.name, 'เลขบัตรประชาชน 13 หลัก': String(p.cid || ''), บ้านเลขที่: p.hno || '', PID: p.id, HN: p.id, อายุ: ageOf(p.birth) }))));
      add('ยังไม่พร้อมเบิก', sorted.filter((r) => missingOf(r).length).map(mk));
      allNos.filter((no) => (byVil[no] || []).length).forEach((no) => add(`ม.${no} ${vname(no)}`, sorted.filter((r) => String(r.villageNo || '-') === no).map(mk)));
      XLSX.writeFile(wb, `iron-report-${todayStr()}.xlsx`);
      setMsg(`ส่งออก Excel แล้ว (ได้รับยา ${total} ราย · คงเหลือ ${remainAll} คน)`);
    } catch (e) { setMsg(`ส่งออก Excel ไม่สำเร็จ: ${e.message || e}`); } finally { setXbusy(false); }
  };

  const Chip = ({ c, children }) => <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${c}`}>{children}</span>;
  return (
    <Modal title="รายงานผลการดำเนินงานโครงการสาวไทยแก้มแดง" wide onClose={onClose} footer={<button className="btn btn-outline" onClick={onClose}>ปิด</button>}>
      <div className="space-y-3 text-sm">
        <div className="rounded-xl bg-rose-50 p-3 text-xs text-rose-900 ring-1 ring-rose-200">เกณฑ์ สปสช.: หญิงไทยอายุ <b>13–45 ปี</b> ทุกสิทธิ · ยาเม็ดเสริมธาตุเหล็กและโฟลิก <b>{IRON_TABLETS} เม็ด/คน/ปี</b> (สัปดาห์ละ 1 เม็ด) · ยืนยันตัวตน (Authen) · อัตราจ่าย <b>{IRON_RATE} บาท/คน/ปี</b> เบิกผ่าน e-Claim รายเดือน · โครงการนี้ไม่แบ่งกลุ่มเสี่ยง</div>
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="ir-from" className="font-semibold">ช่วงวันที่</label>
          <input id="ir-from" type="date" className="input !w-auto" value={from} onChange={(e) => setFrom(e.target.value)} />
          <span>ถึง</span>
          <input id="ir-to" type="date" aria-label="ถึงวันที่" className="input !w-auto" value={to} onChange={(e) => setTo(e.target.value)} />
          <button type="button" className="btn btn-outline !py-1 text-xs" onClick={() => { setFrom(todayStr()); setTo(todayStr()); }}>วันนี้</button>
          <button type="button" className="btn btn-outline !py-1 text-xs" onClick={() => { setFrom(fyStartOf()); setTo(''); }}>ทั้งปีงบ</button>
          <span className="flex-1" />
          <button type="button" className="btn btn-outline !py-1.5 text-xs" onClick={copy}><Copy className="h-4 w-4" /> คัดลอก</button>
          <button type="button" disabled={xbusy} className="btn btn-outline !py-1.5 text-xs" onClick={exportExcel}>{xbusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileSpreadsheet className="h-4 w-4" />} ส่งออก Excel</button>
          <button type="button" className="btn btn-outline !py-1.5 text-xs" onClick={() => printRecipients(true)} title="พิมพ์เฉพาะรายชื่อผู้ได้รับยาวันนี้ (A4 แนวตั้ง)"><FileText className="h-4 w-4" /> ผู้ได้รับยาวันนี้</button>
          <button type="button" className="btn btn-outline !py-1.5 text-xs" onClick={() => printRecipients(false)} title="พิมพ์รายชื่อผู้ได้รับยาทั้งหมดในปีงบประมาณ (A4 แนวตั้ง)"><FileText className="h-4 w-4" /> ผู้ได้รับยาทั้งหมด</button>
          <button type="button" className="btn btn-outline !py-1.5 text-xs" onClick={() => printScreening(true)} title="แบบคัดกรองที่กรอกข้อมูลแล้วของผู้ได้รับยาวันนี้ ไม่ใส่ชื่อ อสม."><FileText className="h-4 w-4" /> แบบคัดกรองผู้รับยาวันนี้</button>
          <button type="button" className="btn btn-outline !py-1.5 text-xs" onClick={() => printScreening(false)} title="แบบคัดกรองที่กรอกข้อมูลแล้วของผู้ได้รับยาทั้งปีงบ ไม่ใส่ชื่อ อสม."><FileText className="h-4 w-4" /> แบบคัดกรองผู้รับยาทั้งหมด</button>
          <button type="button" className="btn btn-primary !py-1.5 text-xs" onClick={print} title="เปิดหน้าต่างพิมพ์ A4 แนวตั้ง — เลือกปลายทาง “บันทึกเป็น PDF” เพื่อได้ไฟล์ PDF"><FileText className="h-4 w-4" /> ส่งออก PDF / พิมพ์ (A4 แนวตั้ง)</button>
        </div>
        <p className="-mt-1 text-[11px] text-slate-500">กด “ส่งออก PDF” แล้วในหน้าต่างพิมพ์ให้เลือกเครื่องพิมพ์เป็น “บันทึกเป็น PDF” (Save as PDF) · ขนาดกระดาษ A4 แนวตั้งตั้งให้อัตโนมัติ</p>
        {tgErr && <div role="alert" className="rounded-lg bg-amber-50 p-2 text-xs text-amber-900">โหลดรายชื่อเป้าหมายไม่สำเร็จ ({tgErr}) — ส่วน “คงเหลือ” อาจไม่ครบ</div>}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[['เป้าหมายทั้งหมด (คน)', tg ? targetAll : '…', 'from-sky-600 to-cyan-500'], [`ได้รับยาแล้ว (คน)${tg ? ` · ${pct(gotAll, targetAll)}%` : ''}`, tg ? gotAll : '…', 'from-emerald-600 to-teal-500'], ['คงเหลือ ยังไม่ได้รับยา (คน)', tg ? remainAll : '…', 'from-rose-500 to-pink-500'], [`ให้บริการในช่วงนี้ (ราย) · ยา ${tablets.toLocaleString('th-TH')} เม็ด`, total, 'from-amber-500 to-orange-500']].map(([t, n, c]) => <div key={t} className={`rounded-2xl bg-gradient-to-br ${c} p-3 text-white shadow`}><div className="text-xs font-medium opacity-90">{t}</div><div className="text-3xl font-extrabold tabular-nums">{n}</div></div>)}
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          <div className="rounded-xl bg-slate-50 p-2.5 ring-1 ring-slate-200"><div className="mb-1 text-xs font-bold text-slate-600">ผลนำเข้า JHCIS ({total} ราย)</div><div className="flex flex-wrap gap-1.5"><Chip c="bg-emerald-100 text-emerald-800">นำเข้าแล้ว {jh.done}</Chip><Chip c="bg-sky-100 text-sky-800">อยู่ในคิว {jh.queued}</Chip><Chip c="bg-slate-200 text-slate-700">รอนำเข้า {jh.wait}</Chip><Chip c={jh.error ? 'bg-red-100 text-red-800' : 'bg-slate-100 text-slate-500'}>ผิดพลาด {jh.error}</Chip></div></div>
          <div className="rounded-xl bg-slate-50 p-2.5 ring-1 ring-slate-200"><div className="mb-1 text-xs font-bold text-slate-600">ผลเปิดสิทธิ์ Authen</div><div className="flex flex-wrap gap-1.5"><Chip c="bg-emerald-100 text-emerald-800">เปิดแล้ว {au.opened}</Chip><Chip c="bg-amber-100 text-amber-800">รอเปิด {au.requested}</Chip><Chip c="bg-slate-200 text-slate-700">ไม่ได้ขอ {au.none}</Chip>{au.cancelled > 0 && <Chip c="bg-slate-100 text-slate-500">ยกเลิก {au.cancelled}</Chip>}</div></div>
        </div>
        <div className="flex flex-wrap gap-1.5 text-xs"><span className="rounded-full bg-slate-100 px-2.5 py-1">พร้อมเบิก สปสช. {readyPersons} คน (≈ {(readyPersons * IRON_RATE).toLocaleString('th-TH')} บาท)</span><span className="rounded-full bg-violet-50 px-2.5 py-1 text-violet-800">อสม. บันทึก {asm} ราย</span>{dupCid > 0 && <span className="rounded-full bg-amber-100 px-2.5 py-1 text-amber-900">มีผู้รับบริการซ้ำในช่วงนี้ {dupCid} คน (เบิกได้ 1 ครั้ง/คน/ปี)</span>}</div>
        <div className="overflow-x-auto rounded-xl ring-1 ring-slate-200"><table className="w-full text-xs"><thead className="bg-slate-50"><tr><th className="p-2 text-left">หมู่บ้าน</th><th className="p-2">เป้าหมาย</th><th className="p-2 text-emerald-700">ได้รับยาแล้ว</th><th className="p-2 text-rose-700">คงเหลือ</th><th className="p-2">ร้อยละ</th><th className="p-2">ช่วงนี้ (ราย)</th><th className="p-2">ยา (เม็ด)</th></tr></thead><tbody>
          {allNos.map((no) => { const t = targetOf(no); const rm = remain(no).length; const l = byVil[no] || []; return <tr key={no} className="border-t text-center"><td className="p-2 text-left">หมู่ {no} {vname(no)}</td><td>{t}</td><td className="font-semibold text-emerald-700">{t - rm}</td><td className="font-semibold text-rose-700">{rm}</td><td>{pct(t - rm, t)}%</td><td>{personsOf(l)}</td><td>{(personsOf(l) * IRON_TABLETS).toLocaleString('th-TH')}</td></tr>; })}
          <tr className="border-t-2 bg-slate-50 text-center font-bold"><td className="p-2 text-left">รวม</td><td>{targetAll}</td><td className="text-emerald-700">{gotAll}</td><td className="text-rose-700">{remainAll}</td><td>{pct(gotAll, targetAll)}%</td><td>{persons}</td><td>{tablets.toLocaleString('th-TH')}</td></tr></tbody></table></div>
        <div className="flex gap-2" role="tablist">{[['recv', `✅ ผู้ได้รับยา (${total})`], ['rem', `⏳ คงเหลือยังไม่ได้รับยา (${tg ? remainAll : '…'})`]].map(([k, t]) => <button key={k} role="tab" aria-selected={view === k} onClick={() => setView(k)} className={`flex-1 rounded-xl px-3 py-2 text-sm font-semibold ${view === k ? (k === 'recv' ? 'bg-emerald-500 text-white' : 'bg-rose-500 text-white') : 'bg-slate-100 text-slate-700'}`}>{t}</button>)}</div>
        {view === 'recv' ? (!total ? <div className="rounded-xl bg-slate-100 p-4 text-center text-slate-500">ไม่มีผู้รับบริการในช่วงนี้</div> : allNos.filter((no) => (byVil[no] || []).length).map((no) => { const l = byVil[no]; return (
          <section key={no} className="space-y-1.5">
            <h3 className="flex items-center gap-2 text-base font-extrabold"><span className="grid h-8 w-8 place-items-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-500 text-white"><MapPinned className="h-4 w-4" /></span>หมู่ {no} {vname(no)} <span className="text-xs font-normal text-slate-500">{l.length} ราย</span></h3>
            <ol className="space-y-1">{l.map((r, i) => { const mi = missingOf(r); return (
              <li key={r.id} className="rounded-xl bg-white px-3 py-2 ring-1 ring-emerald-100">
                <div className="flex flex-wrap items-center gap-x-2"><b>{i + 1}. {r.name}</b><span className="text-xs text-slate-500">{r.age} ปี · {fmtDate(r.screenDate)} · ยา {IRON_TABLETS} เม็ด</span></div>
                <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs"><span className={`rounded-full px-2 py-0.5 ${r.authen?.status === 'opened' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>Authen: {authenTxt(r)}</span><span className={`rounded-full px-2 py-0.5 ${r.jhcis === 'done' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-700'}`}>JHCIS: {jhTxt(r)}</span>
                  {mi.length ? <span className="inline-flex items-center gap-1 text-amber-800"><TriangleAlert className="h-3.5 w-3.5" /> ขาด: {mi.join(', ')}</span> : <span className="inline-flex items-center gap-1 text-emerald-700"><CheckCircle2 className="h-3.5 w-3.5" /> ครบเงื่อนไข พร้อมเบิก</span>}</div>
              </li>); })}</ol>
          </section>); })
        ) : (!tg ? <div className="flex items-center gap-2 p-4 text-slate-500"><Loader2 className="h-4 w-4 animate-spin" /> กำลังโหลดรายชื่อเป้าหมาย…</div> : !remainAll ? <div className="rounded-xl bg-emerald-50 p-4 text-center text-emerald-800">ไม่มีรายชื่อคงเหลือ — ทุกคนได้รับยาแล้ว 🎉</div> : allNos.filter((no) => remain(no).length).map((no) => { const l = remain(no); return (
          <section key={no} className="space-y-1.5">
            <h3 className="flex items-center gap-2 text-base font-extrabold"><span className="grid h-8 w-8 place-items-center rounded-xl bg-gradient-to-br from-rose-500 to-pink-500 text-white"><MapPinned className="h-4 w-4" /></span>หมู่ {no} {vname(no)} <span className="text-xs font-normal text-slate-500">คงเหลือ {l.length} คน</span></h3>
            <ol className="grid gap-1 sm:grid-cols-2">{l.map((p, i) => <li key={p.id} className="rounded-xl bg-white px-3 py-1.5 text-xs ring-1 ring-rose-100"><b className="text-sm">{i + 1}. {p.name}</b> <span className="text-slate-500">อายุ {ageOf(p.birth)} ปี · บ้านเลขที่ {p.hno || '-'}</span></li>)}</ol>
          </section>); }))}
        {msg && <div className="text-xs text-slate-600" role="status">{msg}</div>}
      </div>
    </Modal>
  );
}
