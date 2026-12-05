// รายงานโครงการสาวไทยแก้มแดง (ยาเม็ดเสริมธาตุเหล็กและกรดโฟลิก) — ไม่มีกลุ่มเสี่ยง · จัดตามเงื่อนไข สปสช.:
// หญิงไทย 13–45 ปี ทุกสิทธิ · ยา 52 เม็ด/คน/ปี (สัปดาห์ละ 1 เม็ด) · ยืนยันตัวตน (Authen) · อัตราจ่าย 80 บาท/คน/ปี
import { useMemo, useState } from 'react';
import { CheckCircle2, Copy, FileSpreadsheet, Loader2, MapPinned, Printer, TriangleAlert } from 'lucide-react';
import { fmtDate, todayStr } from '../../lib/thai';
import { Modal } from '../../components/ui';
import { ironTargetStatus } from '../../lib/ncdPublic';
import { fyStartOf } from './NcdTools';
import { ORG_CSS, fyBEOf, orgBand } from '../../lib/formHeader';

export const IRON_RATE = 80; // บาท/คน/ปี (อัตราจ่ายตาม Fee Schedule — ตรวจประกาศ สปสช. ปีล่าสุดก่อนใช้เบิกจริง)
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const authenTxt = (r) => (r.authen?.status === 'opened' ? 'เปิดสิทธิ์แล้ว' : r.authen?.status === 'requested' ? 'รอเปิดสิทธิ์' : r.authen?.status === 'cancelled' ? 'ยกเลิก' : 'ไม่ได้ขอ');
const jhTxt = (r) => (r.jhcis === 'done' ? 'นำเข้าแล้ว' : r.jhcis === 'queued' ? 'อยู่ในคิว' : r.jhcis === 'error' ? 'ผิดพลาด' : 'รอนำเข้า');

// เงื่อนไขที่ยังขาดก่อนเบิก สปสช. (ไม่ใช่การแบ่งกลุ่มเสี่ยง)
export function missingOf(r) {
  const m = [];
  if (!(r.age >= 13 && r.age <= 45)) m.push('อายุนอกช่วง 13–45 ปี');
  if (r.authen?.status !== 'opened') m.push('ยังไม่ได้เปิดสิทธิ์ (Authen)');
  if (Number(r.ferrousQty) !== 52 || Number(r.folicQty) !== 52) m.push('จำนวนยาไม่ครบ 52 เม็ด/ปี');
  if (r.jhcis !== 'done') m.push('ยังไม่บันทึกใน JHCIS');
  return m;
}

export default function IronReport({ rows, villages, onClose, initDay = false }) {
  const [from, setFrom] = useState(initDay ? todayStr() : fyStartOf()); const [to, setTo] = useState(initDay ? todayStr() : ''); const [msg, setMsg] = useState(''); const [xbusy, setXbusy] = useState(false);
  const vname = (no) => (villages || []).find((v) => String(v.no) === String(no))?.name || '';
  const data = useMemo(() => rows.filter((r) => (!from || r.screenDate >= from) && (!to || r.screenDate <= to)), [rows, from, to]);
  const byVil = useMemo(() => {
    const m = {}; data.forEach((r) => { (m[String(r.villageNo || '-')] ||= []).push(r); });
    Object.values(m).forEach((l) => l.sort((a, b) => String(a.name).localeCompare(String(b.name), 'th')));
    return Object.entries(m).sort((a, b) => (a[0] === '-') - (b[0] === '-') || Number(a[0]) - Number(b[0]));
  }, [data]);
  const total = data.length;
  const persons = new Set(data.map((r) => r.cid || r.id)).size;
  const ready = data.filter((r) => !missingOf(r).length);
  const readyPersons = new Set(ready.map((r) => r.cid || r.id)).size;
  const tabs = data.reduce((a, r) => a + (Number(r.ferrousQty) || 0), 0); const fol = data.reduce((a, r) => a + (Number(r.folicQty) || 0), 0);
  const asm = data.filter((r) => r.source === 'asm').length;
  const rng = `${from ? fmtDate(from) : 'เริ่มต้น'} – ${to ? fmtDate(to) : 'ปัจจุบัน'}`;
  const dupCid = useMemo(() => { const c = {}; data.forEach((r) => { if (r.cid) c[r.cid] = (c[r.cid] || 0) + 1; }); return Object.values(c).filter((n) => n > 1).length; }, [data]);

  const text = () => `รายงานโครงการสาวไทยแก้มแดง (ยาเม็ดเสริมธาตุเหล็กและกรดโฟลิก) ${rng}\nผู้รับบริการ ${total} ราย (${persons} คน) · พร้อมเบิก สปสช. ${readyPersons} คน (${readyPersons * IRON_RATE} บาท)\n` + byVil.map(([no, l]) => `\nหมู่ ${no} ${vname(no)} (${l.length} ราย)\n` + l.map((r, i) => `${i + 1}. ${r.name} ${r.age} ปี Authen: ${authenTxt(r)} · JHCIS: ${jhTxt(r)}`).join('\n')).join('\n');
  const copy = async () => { try { await navigator.clipboard.writeText(text()); setMsg('คัดลอกรายงานแล้ว'); } catch { setMsg('คัดลอกไม่ได้'); } };

  const print = () => {
    const w = window.open('', '_blank'); if (!w) { setMsg('เบราว์เซอร์บล็อกหน้าต่างพิมพ์ กรุณาอนุญาตป๊อปอัป'); return; }
    const sum = `<table><tr><th>หมู่</th><th>ผู้รับบริการ (ราย)</th><th>พร้อมเบิก (ราย)</th><th>ยาเหล็ก (เม็ด)</th><th>โฟลิก (เม็ด)</th></tr>${byVil.map(([no, l]) => `<tr><td>หมู่ ${esc(no)} ${esc(vname(no))}</td><td>${l.length}</td><td>${l.filter((r) => !missingOf(r).length).length}</td><td>${l.reduce((a, r) => a + (Number(r.ferrousQty) || 0), 0)}</td><td>${l.reduce((a, r) => a + (Number(r.folicQty) || 0), 0)}</td></tr>`).join('')}<tr><th>รวม</th><th>${total}</th><th>${ready.length}</th><th>${tabs}</th><th>${fol}</th></tr></table>`;
    const body = byVil.map(([no, l]) => `<h3>หมู่ ${esc(no)} ${esc(vname(no))} (${l.length} ราย)</h3><table><tr><th>ที่</th><th>ชื่อ-สกุล</th><th>อายุ</th><th>วันที่ให้บริการ</th><th>ยาเหล็ก/โฟลิก (เม็ด)</th><th>Authen</th><th>JHCIS</th><th>เงื่อนไข สปสช.</th></tr>${l.map((r, i) => { const mi = missingOf(r); return `<tr><td>${i + 1}</td><td>${esc(r.name)}</td><td>${esc(r.age)}</td><td>${esc(fmtDate(r.screenDate))}</td><td>${esc(r.ferrousQty)}/${esc(r.folicQty)}</td><td>${esc(authenTxt(r))}</td><td>${esc(jhTxt(r))}</td><td>${mi.length ? `ขาด: ${esc(mi.join(', '))}` : 'ครบ'}</td></tr>`; }).join('')}</table>`).join('');
    w.document.write(`<!doctype html><html lang="th"><head><meta charset="utf-8"><title>รายงานสาวไทยแก้มแดง</title><style>${ORG_CSS}@page{size:A4 landscape}body{font-family:'TH Sarabun New','Noto Sans Thai',sans-serif;margin:20px;font-size:14px}h1{font-size:19px;margin:0 0 4px}h3{margin:14px 0 2px;border-bottom:2px solid #333}table{border-collapse:collapse;width:100%;margin-bottom:4px}th,td{border:1px solid #555;padding:3px 6px;text-align:left}th{background:#eee}.n{margin:4px 0;font-size:13px}</style></head><body>${orgBand(fyBEOf(from) || undefined)}<h1>รายงานโครงการสาวไทยแก้มแดง — ยาเม็ดเสริมธาตุเหล็กและกรดโฟลิก (หญิงไทย 13–45 ปี)</h1><div class="n">รพ.สต.บ้านหนองสนม · ช่วงวันที่ ${esc(rng)} · ผู้รับบริการ ${total} ราย (${persons} คน) · พร้อมเบิก สปสช. ${readyPersons} คน · ประมาณการ ${readyPersons * IRON_RATE} บาท (อัตรา ${IRON_RATE} บาท/คน/ปี)</div><div class="n">เกณฑ์ สปสช.: หญิงไทยอายุ 13–45 ปี ทุกสิทธิ · ยา 52 เม็ด/คน/ปี (สัปดาห์ละ 1 เม็ด) · ยืนยันตัวตน (Authen) ด้วยบัตรประชาชน · เบิกผ่าน e-Claim รายเดือน</div>${sum}${body}<script>window.onload=()=>window.print()</script></body></html>`);
    w.document.close();
  };

  const exportExcel = async () => {
    setXbusy(true); setMsg('กำลังดึง PID จากทะเบียน JHCIS แล้วสร้างไฟล์ Excel…');
    try {
      const nos = byVil.map(([no]) => no).filter((n) => n !== '-'); const pidOf = new Map(); let fail = 0;
      await Promise.all(nos.map(async (v) => { try { const r = await ironTargetStatus({ v }); (r?.people || []).forEach((p) => { if (p.cid) pidOf.set(String(p.cid), String(p.id)); }); } catch { fail += 1; } }));
      const sorted = [...data].sort((a, b) => Number(a.villageNo || 999) - Number(b.villageNo || 999) || String(a.name).localeCompare(String(b.name), 'th'));
      const mk = (r, i) => { const pid = pidOf.get(String(r.cid)) || ''; const mi = missingOf(r);
        return { ที่: i + 1, หมู่: r.villageNo || '', ชื่อบ้าน: vname(r.villageNo), 'ชื่อ-สกุล': r.name, 'เลขบัตรประชาชน 13 หลัก': String(r.cid || ''), บ้านเลขที่: r.houseNo || '', PID: pid, HN: pid, อายุ: r.age, วันที่ให้บริการ: r.screenDate, 'ยาเหล็ก (Ferrous fumarate) เม็ด': r.ferrousQty ?? '', 'กรดโฟลิก เม็ด': r.folicQty ?? '', 'ผล Authen': authenTxt(r), 'สถานะ JHCIS': jhTxt(r), visitno: r.jhcisVisitno || '', ผู้คัดกรอง: r.screenedBy || '', 'เงื่อนไข สปสช.': mi.length ? `ขาด: ${mi.join('; ')}` : 'ครบ — พร้อมเบิก' }; };
      const XLSX = await import('xlsx'); const wb = XLSX.utils.book_new();
      const add = (name, rowsx) => { const ws = XLSX.utils.json_to_sheet(rowsx.length ? rowsx : [{ ข้อมูล: 'ไม่มีรายการ' }]); ws['!cols'] = Object.keys(rowsx[0] || { x: 1 }).map((k) => ({ wch: k.startsWith('เงื่อนไข') ? 50 : k === 'ชื่อ-สกุล' ? 26 : k.startsWith('เลขบัตร') ? 18 : 14 })); XLSX.utils.book_append_sheet(wb, ws, String(name).replace(/[\\/?*[\]:]/g, ' ').slice(0, 31)); };
      add('สรุป', [...byVil.map(([no, l]) => ({ หมู่: no, ชื่อบ้าน: vname(no), 'ผู้รับบริการ (ราย)': l.length, 'พร้อมเบิก (ราย)': l.filter((r) => !missingOf(r).length).length, 'ยาเหล็ก (เม็ด)': l.reduce((a, r) => a + (Number(r.ferrousQty) || 0), 0), 'โฟลิก (เม็ด)': l.reduce((a, r) => a + (Number(r.folicQty) || 0), 0) })), { หมู่: 'รวม', ชื่อบ้าน: '', 'ผู้รับบริการ (ราย)': total, 'พร้อมเบิก (ราย)': ready.length, 'ยาเหล็ก (เม็ด)': tabs, 'โฟลิก (เม็ด)': fol }, { หมู่: `ประมาณการเบิก ${readyPersons} คน × ${IRON_RATE} บาท = ${readyPersons * IRON_RATE} บาท` }]);
      add('ทั้งหมด', sorted.map(mk));
      add('ยังไม่พร้อมเบิก', sorted.filter((r) => missingOf(r).length).map(mk));
      byVil.forEach(([no]) => add(`ม.${no} ${vname(no)}`, sorted.filter((r) => String(r.villageNo || '-') === no).map(mk)));
      XLSX.writeFile(wb, `iron-report-${todayStr()}.xlsx`);
      setMsg(`ส่งออก Excel แล้ว (${total} ราย)${fail ? ` · ดึง PID ไม่ได้ ${fail} หมู่ ช่อง PID/HN อาจว่าง` : ''}`);
    } catch (e) { setMsg(`ส่งออก Excel ไม่สำเร็จ: ${e.message || e}`); } finally { setXbusy(false); }
  };

  return (
    <Modal title="รายงานโครงการสาวไทยแก้มแดง" wide onClose={onClose} footer={<button className="btn btn-outline" onClick={onClose}>ปิด</button>}>
      <div className="space-y-3 text-sm">
        <div className="rounded-xl bg-rose-50 p-3 text-xs text-rose-900 ring-1 ring-rose-200">เกณฑ์ สปสช.: หญิงไทยอายุ <b>13–45 ปี</b> ทุกสิทธิ · ยาเม็ดเสริมธาตุเหล็กและกรดโฟลิก <b>52 เม็ด/คน/ปี</b> (สัปดาห์ละ 1 เม็ด) · ยืนยันตัวตน (Authen) · อัตราจ่าย <b>{IRON_RATE} บาท/คน/ปี</b> เบิกผ่าน e-Claim รายเดือน · โครงการนี้ไม่แบ่งกลุ่มเสี่ยง</div>
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="ir-from" className="font-semibold">ช่วงวันที่</label>
          <input id="ir-from" type="date" className="input !w-auto" value={from} onChange={(e) => setFrom(e.target.value)} />
          <span>ถึง</span>
          <input id="ir-to" type="date" aria-label="ถึงวันที่" className="input !w-auto" value={to} onChange={(e) => setTo(e.target.value)} />
          <button type="button" className="btn btn-outline !py-1 text-xs" onClick={() => { setFrom(todayStr()); setTo(todayStr()); }}>วันนี้</button>
          <button type="button" className="btn btn-outline !py-1 text-xs" onClick={() => { setFrom(fyStartOf()); setTo(''); }}>ทั้งปีงบ</button>
          <span className="flex-1" />
          <button type="button" disabled={!total} className="btn btn-outline !py-1.5 text-xs" onClick={copy}><Copy className="h-4 w-4" /> คัดลอก</button>
          <button type="button" disabled={!total || xbusy} className="btn btn-outline !py-1.5 text-xs" onClick={exportExcel}>{xbusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileSpreadsheet className="h-4 w-4" />} ส่งออก Excel</button>
          <button type="button" disabled={!total} className="btn btn-primary !py-1.5 text-xs" onClick={print}><Printer className="h-4 w-4" /> พิมพ์รายงาน</button>
        </div>
        {!total ? <div className="rounded-xl bg-slate-100 p-4 text-center text-slate-500">ไม่มีผู้รับบริการในช่วงนี้</div> : (<>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[['ผู้รับบริการ (ราย)', total, 'from-rose-500 to-pink-500'], ['จำนวนคน', persons, 'from-sky-600 to-cyan-500'], ['พร้อมเบิก สปสช. (คน)', readyPersons, 'from-emerald-600 to-teal-500'], [`ประมาณการ (${IRON_RATE} บ./คน)`, `${(readyPersons * IRON_RATE).toLocaleString('th-TH')} บ.`, 'from-amber-500 to-orange-500']].map(([l, v, t]) => <div key={l} className={`rounded-2xl bg-gradient-to-br ${t} p-3 text-white shadow`}><div className="text-xs opacity-90">{l}</div><div className="text-2xl font-extrabold tabular-nums">{v}</div></div>)}
          </div>
          <div className="flex flex-wrap gap-1.5 text-xs">
            <span className="rounded-full bg-slate-100 px-2.5 py-1">ยาเหล็ก {tabs.toLocaleString('th-TH')} เม็ด</span><span className="rounded-full bg-slate-100 px-2.5 py-1">โฟลิก {fol.toLocaleString('th-TH')} เม็ด</span>
            <span className="rounded-full bg-violet-50 px-2.5 py-1 text-violet-800">อสม. บันทึก {asm} ราย</span>
            {dupCid > 0 && <span className="rounded-full bg-amber-100 px-2.5 py-1 text-amber-900">มีผู้รับบริการซ้ำในช่วงนี้ {dupCid} คน (เบิกได้ 1 ครั้ง/คน/ปี)</span>}
          </div>
          <div className="overflow-x-auto rounded-xl ring-1 ring-slate-200"><table className="w-full text-xs"><thead className="bg-slate-50"><tr><th className="p-2 text-left">หมู่บ้าน</th><th className="p-2">ผู้รับบริการ</th><th className="p-2 text-emerald-700">พร้อมเบิก</th><th className="p-2">ยาเหล็ก (เม็ด)</th><th className="p-2">โฟลิก (เม็ด)</th></tr></thead><tbody>{byVil.map(([no, l]) => <tr key={no} className="border-t text-center"><td className="p-2 text-left font-semibold">หมู่ {no} {vname(no)}</td><td className="p-2">{l.length}</td><td className="p-2 font-bold text-emerald-700">{l.filter((r) => !missingOf(r).length).length}</td><td className="p-2">{l.reduce((a, r) => a + (Number(r.ferrousQty) || 0), 0)}</td><td className="p-2">{l.reduce((a, r) => a + (Number(r.folicQty) || 0), 0)}</td></tr>)}<tr className="border-t bg-slate-50 text-center font-bold"><td className="p-2 text-left">รวม</td><td>{total}</td><td>{ready.length}</td><td>{tabs}</td><td>{fol}</td></tr></tbody></table></div>
          {byVil.map(([no, l]) => (
            <section key={no} className="space-y-1.5">
              <h3 className="flex items-center gap-2 text-base font-extrabold"><span className="grid h-8 w-8 place-items-center rounded-xl bg-gradient-to-br from-rose-500 to-pink-500 text-white"><MapPinned className="h-4 w-4" /></span>หมู่ {no} {vname(no)} <span className="text-xs font-normal text-slate-500">{l.length} ราย</span></h3>
              <ol className="space-y-1">{l.map((r, i) => { const mi = missingOf(r); return (
                <li key={r.id} className="rounded-xl bg-white px-3 py-2 ring-1 ring-rose-100">
                  <div className="flex flex-wrap items-center gap-x-2"><b>{i + 1}. {r.name}</b><span className="text-xs text-slate-500">{r.age} ปี · {fmtDate(r.screenDate)} · ยา {r.ferrousQty}/{r.folicQty} เม็ด</span></div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs"><span className={`rounded-full px-2 py-0.5 ${r.authen?.status === 'opened' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>Authen: {authenTxt(r)}</span><span className={`rounded-full px-2 py-0.5 ${r.jhcis === 'done' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-700'}`}>JHCIS: {jhTxt(r)}</span>
                    {mi.length ? <span className="inline-flex items-center gap-1 text-amber-800"><TriangleAlert className="h-3.5 w-3.5" /> ขาด: {mi.join(', ')}</span> : <span className="inline-flex items-center gap-1 text-emerald-700"><CheckCircle2 className="h-3.5 w-3.5" /> ครบเงื่อนไข พร้อมเบิก</span>}</div>
                </li>); })}</ol>
            </section>
          ))}
        </>)}
        {msg && <div className="text-xs text-slate-600" role="status">{msg}</div>}
      </div>
    </Modal>
  );
}
