// รายงานหลังนำเข้า JHCIS (3 ฉบับ): ① ผู้รับบริการวันนี้ ② เปิดสิทธิ์และนำเข้าสำเร็จ ③ ผลการคัดกรอง ปกติ/ผิดปกติ — พิมพ์/PDF และ Excel
import { useMemo, useState } from 'react';
import { FileSpreadsheet, Printer } from 'lucide-react';
import { Modal } from '../../components/ui';
import { fmtDate, todayStr } from '../../lib/thai';
import { exportXlsx } from '../../lib/exportFile';
import { ORG_CSS, fyBEOf, orgBand } from '../../lib/formHeader';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const toD = (t) => (t?.toDate ? t.toDate() : t?.seconds ? new Date(t.seconds * 1000) : t ? new Date(t) : null);
const iso = (t) => { const d = toD(t); if (!d || Number.isNaN(d.getTime())) return ''; const p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
const hm = (t) => { const d = toD(t); return d && !Number.isNaN(d.getTime()) ? d.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }) + ' น.' : '-'; };
const maskCid = (c) => { const s = String(c || '').replace(/\D/g, ''); return s.length === 13 ? `x-xxxx-xxxxx-${s.slice(10, 12)}-${s.slice(12)}` : '-'; };
const byV = (a, b) => (Number(a.villageNo) || 999) - (Number(b.villageNo) || 999) || String(a.name || '').localeCompare(String(b.name || ''), 'th');
const CSS = `${ORG_CSS}@page{size:A4 portrait;margin:12mm}*{box-sizing:border-box}body{font-family:'TH Sarabun New','Sarabun','Noto Sans Thai',sans-serif;margin:0;font-size:12pt;color:#000}h1{font-size:16pt;margin:4px 0 0;text-align:center}.sub{text-align:center;font-size:11pt;margin-bottom:6px}.sum{display:flex;gap:8px;margin:6px 0}.sum div{flex:1;border:1px solid #333;padding:4px;text-align:center}.sum b{display:block;font-size:15pt}table{border-collapse:collapse;width:100%;margin-top:4px}th,td{border:1px solid #333;padding:2px 4px;font-size:10.5pt;text-align:center}td.l{text-align:left}th{background:#eee}.red{color:#b91c1c;font-weight:bold}thead{display:table-header-group}tr{page-break-inside:avoid}.sig{margin-top:18px;display:flex;justify-content:flex-end}.sig div{text-align:center;width:260px;line-height:1.5}h2{font-size:12.5pt;margin:10px 0 2px}`;

export default function ImportReports({ rows, villages, onClose }) {
  const [date, setDate] = useState(todayStr()); const [msg, setMsg] = useState('');
  const hep = (rows || []).some((r) => r.program === 'hep');
  const vname = (no) => (villages || []).find((v) => String(v.no) === String(no))?.name || '';
  const fy = fyBEOf(date) || '2570'; const prog = hep ? 'คัดกรองไวรัสตับอักเสบ บี และ ซี' : 'คัดกรอง';
  // ผลคัดกรอง ปกติ/ผิดปกติ (ไวรัสตับอักเสบ: บี/ซี · อื่นๆ: ความดัน ≥140/90)
  const result = (r) => {
    if (r.program === 'hep') { const t = [r.hbsag && `บี ${r.hbsag === 'pos' ? 'ผิดปกติ (1.0)' : 'ปกติ (0.0)'}`, r.hcv && `ซี ${r.hcv === 'pos' ? 'ผิดปกติ (1.0)' : 'ปกติ (0.0)'}`].filter(Boolean); return { text: t.join(' · ') || '-', abn: r.hbsag === 'pos' || r.hcv === 'pos', has: t.length > 0 }; }
    const s = Number(r.sbp1 || r.sbp), d = Number(r.dbp1 || r.dbp); if (s && d) return { text: `BP ${s}/${d} ${s >= 140 || d >= 90 ? 'ผิดปกติ' : 'ปกติ'}`, abn: s >= 140 || d >= 90, has: true };
    return { text: '-', abn: false, has: false };
  };
  const au = (r) => (r.authen?.status === 'opened' ? `เปิดสิทธิ์แล้ว ${hm(r.authen.doneAt)}${r.authen.auto ? ' (QM อัตโนมัติ)' : ''}` : r.authen?.status === 'requested' ? 'รอเปิดสิทธิ์' : r.authen?.status === 'cancelled' ? 'ยกเลิก' : 'ไม่ขอ');
  const jh = (r) => (r.jhcis === 'done' ? `นำเข้าแล้ว ${hm(r.jhcisAt)}` : r.jhcis === 'queued' ? 'อยู่ในคิว' : r.jhcis === 'error' ? 'ผิดพลาด' : 'รอนำเข้า');
  const served = useMemo(() => (rows || []).filter((r) => String(r.screenDate).slice(0, 10) === date).sort(byV), [rows, date]);
  const opened = useMemo(() => (rows || []).filter((r) => (r.authen?.status === 'opened' && iso(r.authen.doneAt) === date) || (r.jhcis === 'done' && iso(r.jhcisAt) === date)).sort(byV), [rows, date]);
  const nOpen = opened.filter((r) => r.authen?.status === 'opened' && iso(r.authen.doneAt) === date).length; const nImp = opened.filter((r) => r.jhcis === 'done' && iso(r.jhcisAt) === date).length;
  const nBoth = opened.filter((r) => r.authen?.status === 'opened' && r.jhcis === 'done').length;
  const resRows = served.filter((r) => result(r).has); const abn = resRows.filter((r) => result(r).abn);
  const open = (title, body) => { const w = window.open('', '_blank'); if (!w) { setMsg('เบราว์เซอร์บล็อกหน้าต่างพิมพ์ กรุณาอนุญาตป๊อปอัป'); return; } w.document.write(`<!doctype html><html lang="th"><head><meta charset="utf-8"><title>${esc(title)}</title><style>${CSS}</style></head><body>${orgBand(fy)}<h1>${esc(title)}</h1><div class="sub">โครงการ${esc(prog)} · วันที่ ${esc(fmtDate(date))}</div>${body}<div class="sig"><div>ลงชื่อ ................................................<br>(................................................)<br>ผู้รายงาน</div></div><script>window.onload=function(){setTimeout(function(){window.print()},500)}<\/script></body></html>`); w.document.close(); };
  const sum = (a) => `<div class="sum">${a.map(([l, n]) => `<div><b>${n}</b>${esc(l)}</div>`).join('')}</div>`;
  const row = (cells) => `<tr>${cells.map((c, i) => `<td${i === 1 ? ' class="l"' : ''}>${c}</td>`).join('')}</tr>`;

  const p1 = () => open('รายงานผู้รับบริการวันนี้', `${sum([['ผู้รับบริการทั้งหมด (ราย)', served.length], ['เปิดสิทธิ์แล้ว', served.filter((r) => r.authen?.status === 'opened').length], ['นำเข้า JHCIS แล้ว', served.filter((r) => r.jhcis === 'done').length], ['ยังไม่นำเข้า', served.filter((r) => r.jhcis !== 'done').length]])}<table><thead><tr><th>ที่</th><th>ชื่อ-สกุล</th><th>หมู่</th><th>เลขบัตร</th><th>ผลคัดกรอง</th><th>Authen</th><th>JHCIS</th></tr></thead><tbody>${served.map((r, i) => row([i + 1, esc(r.name), esc(r.villageNo || '-'), maskCid(r.cid), esc(result(r).text), esc(au(r)), esc(jh(r))])).join('')}</tbody></table>`);
  const p2 = () => open('รายงานการเปิดสิทธิ์และนำเข้า JHCIS สำเร็จ', `${sum([['เปิดสิทธิ์สำเร็จ', nOpen], ['นำเข้า JHCIS สำเร็จ', nImp], ['สำเร็จครบทั้งสองขั้น', nBoth], ['เปิดสิทธิ์แล้วยังไม่นำเข้า', opened.filter((r) => r.authen?.status === 'opened' && r.jhcis !== 'done').length]])}<table><thead><tr><th>ที่</th><th>ชื่อ-สกุล</th><th>หมู่</th><th>เลขบัตร</th><th>เปิดสิทธิ์</th><th>นำเข้า JHCIS</th><th>visitno</th><th>ผู้ให้บริการ</th></tr></thead><tbody>${opened.map((r, i) => row([i + 1, esc(r.name), esc(r.villageNo || '-'), maskCid(r.cid), esc(r.authen?.status === 'opened' ? `${hm(r.authen.doneAt)}${r.authen.auto ? ' QM' : ' เอง'}` : '-'), esc(r.jhcis === 'done' ? hm(r.jhcisAt) : jh(r)), esc(r.jhcisVisitno || '-'), esc(r.screener?.name || r.screener?.username || '-')])).join('')}</tbody></table>`);
  const p3 = () => open('รายงานผลการบันทึกค่าการคัดกรอง ปกติ / ผิดปกติ', `${sum([['บันทึกผลทั้งหมด (ราย)', resRows.length], ['ปกติ', resRows.length - abn.length], ['ผิดปกติ', abn.length], ['ร้อยละผิดปกติ', `${resRows.length ? Math.round((abn.length / resRows.length) * 1000) / 10 : 0}%`]])}${abn.length ? `<h2>รายชื่อผลผิดปกติ (ต้องติดตาม/ส่งต่อ)</h2><table><thead><tr><th>ที่</th><th>ชื่อ-สกุล</th><th>หมู่</th><th>เลขบัตร</th><th>ผล</th><th>เบอร์โทร</th></tr></thead><tbody>${abn.map((r, i) => row([i + 1, esc(r.name), esc(r.villageNo || '-'), maskCid(r.cid), `<span class="red">${esc(result(r).text)}</span>`, esc(r.phone || r.authen?.phone || '-')])).join('')}</tbody></table>` : '<p>ไม่พบผลผิดปกติในวันนี้</p>'}<h2>ผลการตรวจทั้งหมด</h2><table><thead><tr><th>ที่</th><th>ชื่อ-สกุล</th><th>หมู่</th><th>เลขบัตร</th><th>ผล</th></tr></thead><tbody>${resRows.map((r, i) => row([i + 1, esc(r.name), esc(r.villageNo || '-'), maskCid(r.cid), result(r).abn ? `<span class="red">${esc(result(r).text)}</span>` : esc(result(r).text)])).join('')}</tbody></table>`);
  const xl = (kind) => {
    const f = `${kind}-${date}`;
    if (kind === 'ผู้รับบริการ') exportXlsx(served.map((r, i) => ({ ที่: i + 1, 'ชื่อ-สกุล': r.name, หมู่: r.villageNo || '', ชื่อบ้าน: vname(r.villageNo), เลขบัตร: String(r.cid || ''), ผลคัดกรอง: result(r).text, Authen: au(r), JHCIS: jh(r) })), 'ผู้รับบริการ', f);
    else if (kind === 'เปิดสิทธิ์-นำเข้า') exportXlsx(opened.map((r, i) => ({ ที่: i + 1, 'ชื่อ-สกุล': r.name, หมู่: r.villageNo || '', เลขบัตร: String(r.cid || ''), เปิดสิทธิ์: r.authen?.status === 'opened' ? hm(r.authen.doneAt) : '-', วิธีเปิดสิทธิ์: r.authen?.auto ? 'QM อัตโนมัติ' : r.authen?.status === 'opened' ? 'เจ้าหน้าที่เอง' : '-', 'นำเข้า JHCIS': r.jhcis === 'done' ? hm(r.jhcisAt) : jh(r), 'visitno': r.jhcisVisitno || '', ผู้ให้บริการ: r.screener?.name || r.screener?.username || '' })), 'เปิดสิทธิ์-นำเข้า', f);
    else exportXlsx(resRows.map((r, i) => ({ ที่: i + 1, 'ชื่อ-สกุล': r.name, หมู่: r.villageNo || '', เลขบัตร: String(r.cid || ''), ผล: result(r).text, สรุป: result(r).abn ? 'ผิดปกติ' : 'ปกติ', เบอร์โทร: r.phone || r.authen?.phone || '' })), 'ผลคัดกรอง', f);
  };
  const Card = ({ n, title, desc, cnt, onPrint, onXl, tone }) => (
    <div className={`rounded-2xl border bg-white p-3 shadow-sm ${tone}`}>
      <div className="flex items-center gap-2"><span className="grid h-7 w-7 place-items-center rounded-full bg-slate-800 text-sm font-bold text-white">{n}</span><b>{title}</b><span className="ml-auto rounded-full bg-slate-100 px-2 py-0.5 text-xs font-bold">{cnt} ราย</span></div>
      <p className="mt-1 text-xs text-slate-600">{desc}</p>
      <div className="mt-2 flex flex-wrap gap-2"><button type="button" disabled={!cnt} onClick={onPrint} className="btn btn-primary !py-1.5 text-xs disabled:opacity-50"><Printer className="h-4 w-4" /> พิมพ์ / PDF</button><button type="button" disabled={!cnt} onClick={onXl} className="btn btn-outline !py-1.5 text-xs disabled:opacity-50"><FileSpreadsheet className="h-4 w-4" /> Excel</button></div>
    </div>);
  return (
    <Modal title="รายงานหลังนำเข้า JHCIS" wide onClose={onClose} footer={<button className="btn btn-outline" onClick={onClose}>ปิด</button>}>
      <div className="space-y-3 text-sm">
        <label className="inline-flex items-center gap-2 font-semibold">วันที่รายงาน<input type="date" value={date} onChange={(e) => setDate(e.target.value || todayStr())} className="rounded-lg border border-slate-300 px-2 py-1.5 text-sm" /></label>
        <div className="grid gap-3 sm:grid-cols-3">
          <Card n="1" title="ผู้รับบริการวันนี้" desc="รายชื่อผู้รับบริการคัดกรองตามวันที่ พร้อมผลคัดกรอง สถานะ Authen และ JHCIS" cnt={served.length} onPrint={p1} onXl={() => xl('ผู้รับบริการ')} tone="border-sky-200" />
          <Card n="2" title="เปิดสิทธิ์และนำเข้าสำเร็จ" desc="รายชื่อที่เปิดสิทธิ์ผ่าน QM และ/หรือ นำเข้า JHCIS สำเร็จในวันนั้น พร้อมเวลาและ visitno" cnt={opened.length} onPrint={p2} onXl={() => xl('เปิดสิทธิ์-นำเข้า')} tone="border-emerald-200" />
          <Card n="3" title="ผลการคัดกรอง ปกติ/ผิดปกติ" desc={`สรุปผลปกติ/ผิดปกติ และรายชื่อผู้ผิดปกติที่ต้องติดตาม${abn.length ? ` — ผิดปกติ ${abn.length} ราย` : ''}`} cnt={resRows.length} onPrint={p3} onXl={() => xl('ผลคัดกรอง')} tone="border-rose-200" />
        </div>
        {msg && <div role="alert" className="text-xs text-red-600">{msg}</div>}
        <p className="text-xs text-slate-500">ในหน้าต่างพิมพ์เลือกเครื่องพิมพ์ “บันทึกเป็น PDF” เพื่อได้ไฟล์ · เลขบัตรในรายงานถูกปิดบังบางส่วน</p>
      </div>
    </Modal>
  );
}
