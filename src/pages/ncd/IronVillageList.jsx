// รายชื่อรายหมู่บ้านของโครงการสาวไทยแก้มแดง แยก "รับยาแล้ว" กับ "ยังไม่รับ" — ดูบนหน้าจอ คัดลอก ส่งออก Excel และพิมพ์ A4 แนวตั้ง
import { useEffect, useMemo, useState } from 'react';
import { Copy, FileSpreadsheet, FileText, Loader2 } from 'lucide-react';
import { Modal } from '../../components/ui';
import { fmtDate, todayStr } from '../../lib/thai';
import { ironTargetStatus } from '../../lib/ncdPublic';
import { ORG_CSS, fyBEOf, orgBand } from '../../lib/formHeader';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ageOf = (b) => { const x = String(b || '').split('-').map(Number); if (!x[0]) return ''; const n = new Date(); let a = n.getFullYear() - x[0]; if (n.getMonth() + 1 < x[1] || (n.getMonth() + 1 === x[1] && n.getDate() < x[2])) a -= 1; return a; };
const stTxt = (p) => (p.status === 'jh' ? 'รับยาแล้ว (JHCIS)' : p.status === 'app' ? 'บันทึกในแอปแล้ว รอนำเข้า JHCIS' : 'ยังไม่ได้รับยา');

export default function IronVillageList({ no, name, initTab = 'recv', onClose }) {
  const [people, setPeople] = useState(null); const [err, setErr] = useState(''); const [tab, setTab] = useState(initTab); const [msg, setMsg] = useState(''); const [q, setQ] = useState('');
  useEffect(() => { let live = true; ironTargetStatus({ v: String(no) }).then((r) => live && setPeople(r?.people || [])).catch((e) => { if (live) { setPeople([]); setErr(e.message || 'โหลดรายชื่อไม่สำเร็จ'); } }); return () => { live = false; }; }, [no]);
  const sorted = useMemo(() => [...(people || [])].sort((a, b) => String(a.hno || '').localeCompare(String(b.hno || ''), 'th', { numeric: true }) || String(a.name).localeCompare(String(b.name), 'th')), [people]);
  const recv = sorted.filter((p) => p.status); const rem = sorted.filter((p) => !p.status);
  const base = tab === 'recv' ? recv : rem;
  const list = q.trim() ? base.filter((p) => `${p.name} ${p.hno || ''}`.includes(q.trim())) : base;
  const label = tab === 'recv' ? 'รับยาแล้ว' : 'ยังไม่ได้รับยา';
  const title = `รายชื่อ${label} หมู่ ${no} ${name || ''}`.trim();

  const copy = async () => { try { await navigator.clipboard.writeText(`${title} (${list.length} คน)\n` + list.map((p, i) => `${i + 1}. ${p.name} อายุ ${ageOf(p.birth)} บ้านเลขที่ ${p.hno || '-'}${tab === 'recv' ? ` · ${stTxt(p)}` : ''}`).join('\n')); setMsg(`คัดลอก ${list.length} รายชื่อแล้ว`); } catch { setMsg('คัดลอกไม่ได้'); } };
  const excel = async () => {
    try {
      const XLSX = await import('xlsx'); const wb = XLSX.utils.book_new();
      const mk = (l) => l.map((p, i) => ({ ที่: i + 1, 'ชื่อ-สกุล': p.name, 'เลขบัตรประชาชน 13 หลัก': String(p.cid || ''), อายุ: ageOf(p.birth), บ้านเลขที่: p.hno || '', หมู่: no, ชื่อบ้าน: name || '', PID: p.id, HN: p.id, สถานะ: stTxt(p) }));
      [['รับยาแล้ว', recv], ['ยังไม่ได้รับยา', rem]].forEach(([n, l]) => { const ws = XLSX.utils.json_to_sheet(l.length ? mk(l) : [{ ข้อมูล: 'ไม่มีรายการ' }]); ws['!cols'] = [6, 26, 18, 6, 12, 6, 14, 10, 10, 30].map((wch) => ({ wch })); XLSX.utils.book_append_sheet(wb, ws, n); });
      XLSX.writeFile(wb, `iron-ม${no}-${todayStr()}.xlsx`); setMsg('ส่งออก Excel แล้ว (2 ชีต: รับยาแล้ว / ยังไม่ได้รับยา)');
    } catch (e) { setMsg(`ส่งออก Excel ไม่สำเร็จ: ${e.message || e}`); }
  };
  const print = () => {
    const w = window.open('', '_blank'); if (!w) { setMsg('เบราว์เซอร์บล็อกหน้าต่างพิมพ์ กรุณาอนุญาตป๊อปอัป'); return; }
    const fy = fyBEOf(todayStr()) || '2570';
    w.document.write(`<!doctype html><html lang="th"><head><meta charset="utf-8"><title>${esc(title)}</title><style>${ORG_CSS}@page{size:A4 portrait;margin:12mm}*{box-sizing:border-box}body{font-family:'TH Sarabun New','Sarabun','Noto Sans Thai',sans-serif;margin:0;font-size:12pt;color:#000}h1{font-size:15pt;margin:4px 0 0;text-align:center}.sub{text-align:center;font-size:11pt;margin-bottom:6px}table{border-collapse:collapse;width:100%}tr{page-break-inside:avoid}th,td{border:1px solid #444;padding:2px 5px;text-align:center;font-size:11pt}th{background:#eee}td.l{text-align:left}thead{display:table-header-group}</style></head><body>${orgBand(fy)}<h1>${esc(title)}</h1><div class="sub">โครงการหญิงไทยแก้มแดง ปีงบประมาณ ${esc(fy)} · ${list.length} คน · พิมพ์เมื่อ ${esc(fmtDate(todayStr()))}</div><table><thead><tr><th style="width:28px">ที่</th><th>ชื่อ-สกุล</th><th style="width:40px">อายุ</th><th style="width:70px">บ้านเลขที่</th><th style="width:110px">เลขบัตร (ปิดบัง)</th><th style="width:130px">${tab === 'recv' ? 'สถานะ' : 'หมายเหตุ'}</th></tr></thead><tbody>${list.map((p, i) => `<tr><td>${i + 1}</td><td class="l">${esc(p.name)}</td><td>${esc(ageOf(p.birth))}</td><td>${esc(p.hno || '-')}</td><td>${esc(p.mask || '-')}</td><td>${tab === 'recv' ? esc(stTxt(p)) : ''}</td></tr>`).join('')}</tbody></table><script>window.onload=function(){setTimeout(function(){window.print()},500)}<\/script></body></html>`);
    w.document.close();
  };

  return (
    <Modal title={`หมู่ ${no} ${name || ''} — รับยาแล้ว / ยังไม่รับ`} wide onClose={onClose} footer={<button className="btn btn-outline" onClick={onClose}>ปิด</button>}>
      <div className="space-y-3 text-sm">
        {err && <div role="alert" className="rounded-lg bg-red-50 p-2 text-xs text-red-700">{err}</div>}
        {!people ? <div className="flex items-center gap-2 text-slate-500"><Loader2 className="h-4 w-4 animate-spin" /> กำลังโหลดรายชื่อ…</div> : (<>
          <div className="flex gap-2" role="tablist">{[['recv', `✅ รับยาแล้ว (${recv.length})`, 'bg-emerald-500'], ['rem', `⏳ ยังไม่ได้รับยา (${rem.length})`, 'bg-rose-500']].map(([k, t, c]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`flex-1 rounded-xl px-3 py-2 text-sm font-bold ${tab === k ? `${c} text-white shadow` : 'bg-slate-100 text-slate-700'}`}>{t}</button>)}</div>
          <div className="flex flex-wrap items-center gap-2">
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="ค้นหาชื่อ / บ้านเลขที่" className="w-48 rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm" />
            <span className="flex-1" />
            <button type="button" className="btn btn-outline !py-1.5 text-xs" onClick={copy} disabled={!list.length}><Copy className="h-4 w-4" /> คัดลอก</button>
            <button type="button" className="btn btn-outline !py-1.5 text-xs" onClick={excel}><FileSpreadsheet className="h-4 w-4" /> ส่งออก Excel</button>
            <button type="button" className="btn btn-primary !py-1.5 text-xs" onClick={print} disabled={!list.length}><FileText className="h-4 w-4" /> พิมพ์ / PDF ({label})</button>
          </div>
          {msg && <div className="text-xs text-emerald-700" role="status">{msg}</div>}
          {!list.length ? <div className="rounded-xl bg-slate-100 p-4 text-center text-slate-500">ไม่มีรายชื่อ</div> : (
            <ol className="grid gap-1 sm:grid-cols-2">{list.map((p, i) => <li key={p.id} className={`rounded-xl bg-white px-3 py-1.5 text-xs ring-1 ${tab === 'recv' ? 'ring-emerald-100' : 'ring-rose-100'}`}><b className="text-sm">{i + 1}. {p.name}</b> <span className="text-slate-500">อายุ {ageOf(p.birth)} ปี · บ้านเลขที่ {p.hno || '-'}</span>{tab === 'recv' && <div className={p.status === 'jh' ? 'text-emerald-700' : 'text-sky-700'}>{stTxt(p)}</div>}</li>)}</ol>
          )}
        </>)}
      </div>
    </Modal>
  );
}
