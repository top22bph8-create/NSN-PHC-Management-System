// รายงานผลคัดกรองแยกรายหมู่บ้าน: ปกติ / กลุ่มเสี่ยง / สงสัย-ส่งต่อ พร้อมเหตุผลที่เสี่ยง และแจ้งเตือนเมื่อพบกลุ่มเสี่ยง
import { useMemo, useState } from 'react';
import { AlertTriangle, Copy, MapPinned, Printer } from 'lucide-react';
import { fmtDate } from '../../lib/thai';
import { Modal } from '../../components/ui';
import { classifyBp, classifyGlucose } from '../../lib/ncdScreen';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const LBL = { normal: 'ปกติ', risk: 'กลุ่มเสี่ยง', suspect: 'สงสัย/ส่งต่อ' };
const TONE = { normal: 'bg-emerald-50 ring-emerald-200 text-emerald-900', risk: 'bg-amber-50 ring-amber-200 text-amber-900', suspect: 'bg-red-50 ring-red-200 text-red-900' };
const DOT = { normal: 'bg-emerald-500', risk: 'bg-amber-400', suspect: 'bg-red-500' };

// เหตุผลที่เสี่ยง: ความดัน/น้ำตาลที่เกินเกณฑ์ + ปัจจัยเสี่ยงที่บันทึกไว้
export function reasonsOf(r) {
  const out = [];
  const bp = classifyBp(r.bpSys, r.bpDia);
  if (bp && bp.index >= 1) out.push(`ความดัน ${bp.sys}/${bp.dia} (${bp.label})`);
  const gl = classifyGlucose(r.glucose, r.fasting);
  if (gl && gl.index >= 1) out.push(`น้ำตาล ${r.glucose} ${r.fasting ? 'อดอาหาร' : 'ไม่อดอาหาร'} (${gl.label})`);
  (r.risks || []).forEach((x) => { if (!out.includes(x)) out.push(x); });
  return out;
}

export default function VillageReport({ rows, villages, onClose }) {
  const [tab, setTab] = useState('all'); const [from, setFrom] = useState(''); const [to, setTo] = useState(''); const [msg, setMsg] = useState('');
  const vname = (no) => (villages || []).find((v) => String(v.no) === String(no))?.name || '';
  const data = useMemo(() => rows.filter((r) => (!from || r.screenDate >= from) && (!to || r.screenDate <= to)), [rows, from, to]);
  const byVil = useMemo(() => {
    const m = {};
    data.forEach((r) => { const k = String(r.villageNo || '-'); (m[k] ||= { normal: [], risk: [], suspect: [] }); (m[k][r.overall] || m[k].normal).push(r); });
    Object.values(m).forEach((g) => Object.values(g).forEach((l) => l.sort((a, b) => String(a.name).localeCompare(String(b.name), 'th'))));
    return Object.entries(m).sort((a, b) => (a[0] === '-') - (b[0] === '-') || Number(a[0]) - Number(b[0]));
  }, [data]);
  const tot = { normal: 0, risk: 0, suspect: 0 }; byVil.forEach(([, g]) => { tot.normal += g.normal.length; tot.risk += g.risk.length; tot.suspect += g.suspect.length; });
  const all = tot.normal + tot.risk + tot.suspect; const alert = tot.risk + tot.suspect;
  const show = (k) => tab === 'all' || tab === k;
  const alertVil = byVil.filter(([, g]) => g.risk.length + g.suspect.length).map(([no, g]) => `หมู่ ${no} (${g.risk.length + g.suspect.length} ราย)`).join(', ');
  const rng = from || to ? ` ช่วงวันที่ ${from ? fmtDate(from) : 'เริ่มต้น'} – ${to ? fmtDate(to) : 'ปัจจุบัน'}` : ' ทั้งปีงบประมาณ';
  const alertTxt = alert ? `แจ้งเตือน: พบกลุ่มเสี่ยง ${tot.risk} ราย และสงสัย/ส่งต่อ ${tot.suspect} ราย — ควรติดตาม/นัดตรวจซ้ำ (${alertVil})` : '';

  const text = () => `รายงานผลการคัดกรอง NCD แยกรายหมู่บ้าน${rng}\nรวม ${all} ราย: ปกติ ${tot.normal} · กลุ่มเสี่ยง ${tot.risk} · สงสัย/ส่งต่อ ${tot.suspect}\n${alertTxt}\n` + byVil.map(([no, g]) => `\n== หมู่ ${no} ${vname(no)} ==\n` + ['normal', 'risk', 'suspect'].filter(show).map((k) => `${LBL[k]} (${g[k].length})\n` + (g[k].map((r, i) => `  ${i + 1}. ${r.name} ${r.age} ปี${k !== 'normal' ? ` — ${reasonsOf(r).join('; ') || '-'}` : ''}`).join('\n') || '  -')).join('\n')).join('\n');
  const copy = async () => { try { await navigator.clipboard.writeText(text()); setMsg('คัดลอกรายงานแล้ว'); } catch { setMsg('คัดลอกไม่ได้'); } };
  const print = () => {
    const w = window.open('', '_blank'); if (!w) { setMsg('เบราว์เซอร์บล็อกหน้าต่างพิมพ์ กรุณาอนุญาตป๊อปอัป'); return; }
    const sum = `<table><tr><th>หมู่</th><th>รวม</th><th>ปกติ</th><th>กลุ่มเสี่ยง</th><th>สงสัย/ส่งต่อ</th></tr>${byVil.map(([no, g]) => `<tr><td>หมู่ ${esc(no)} ${esc(vname(no))}</td><td>${g.normal.length + g.risk.length + g.suspect.length}</td><td>${g.normal.length}</td><td>${g.risk.length}</td><td>${g.suspect.length}</td></tr>`).join('')}<tr><th>รวม</th><th>${all}</th><th>${tot.normal}</th><th>${tot.risk}</th><th>${tot.suspect}</th></tr></table>`;
    const body = byVil.map(([no, g]) => `<h3>หมู่ ${esc(no)} ${esc(vname(no))}</h3>` + ['normal', 'risk', 'suspect'].filter(show).map((k) => `<h4 class="${k}">${LBL[k]} (${g[k].length} ราย)</h4>` + (g[k].length ? `<table><tr><th>ที่</th><th>ชื่อ-สกุล</th><th>อายุ</th>${k === 'normal' ? '' : '<th>เสี่ยงจาก</th>'}</tr>${g[k].map((r, i) => `<tr><td>${i + 1}</td><td>${esc(r.name)}</td><td>${esc(r.age)}</td>${k === 'normal' ? '' : `<td>${esc(reasonsOf(r).join('; ') || '-')}</td>`}</tr>`).join('')}</table>` : '<div class="n">ไม่มี</div>')).join('')).join('');
    w.document.write(`<!doctype html><html lang="th"><head><meta charset="utf-8"><title>รายงานผลคัดกรองแยกหมู่บ้าน</title><style>body{font-family:'TH Sarabun New','Noto Sans Thai',sans-serif;margin:24px;font-size:15px}h1{font-size:20px;margin:0 0 4px}h3{margin:16px 0 2px;border-bottom:2px solid #333}h4{margin:8px 0 2px}.risk{color:#a16207}.suspect{color:#b91c1c}.normal{color:#047857}table{border-collapse:collapse;width:100%;margin-bottom:4px}th,td{border:1px solid #555;padding:3px 6px;text-align:left}th{background:#eee}.n{color:#777;font-size:13px}.al{border:2px solid #b91c1c;background:#fee2e2;padding:6px 10px;margin:8px 0;font-weight:bold}</style></head><body><h1>รายงานผลการคัดกรองกลุ่มเสี่ยง NCD แยกรายหมู่บ้าน</h1><div>รพ.สต.บ้านหนองสนม ·${esc(rng)} · รวม ${all} ราย</div>${alert ? `<div class="al">⚠ ${esc(alertTxt)}</div>` : ''}${sum}${body}<script>window.onload=()=>window.print()</script></body></html>`);
    w.document.close();
  };

  const TABS = [['all', `ทั้งหมด (${all})`], ['normal', `ปกติ (${tot.normal})`], ['risk', `กลุ่มเสี่ยง (${tot.risk})`], ['suspect', `สงสัย/ส่งต่อ (${tot.suspect})`]];
  return (
    <Modal title="รายงานผลคัดกรองแยกหมู่บ้าน" wide onClose={onClose} footer={<button className="btn btn-outline" onClick={onClose}>ปิด</button>}>
      <div className="space-y-3 text-sm">
        {alert > 0 && <div role="alert" className="flex gap-2 rounded-2xl border-2 border-red-300 bg-red-50 p-3 text-red-900"><AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" /><div><b>แจ้งเตือน: พบกลุ่มเสี่ยง {tot.risk} ราย{tot.suspect ? ` และสงสัย/ส่งต่อ ${tot.suspect} ราย` : ''}</b><div className="text-xs">ควรติดตาม/นัดตรวจซ้ำ หมู่บ้านที่พบ: {alertVil}</div></div></div>}
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="vr-from" className="font-semibold">ช่วงวันที่</label>
          <input id="vr-from" type="date" className="input !w-auto" value={from} onChange={(e) => setFrom(e.target.value)} />
          <span>ถึง</span>
          <input id="vr-to" type="date" aria-label="ถึงวันที่" className="input !w-auto" value={to} onChange={(e) => setTo(e.target.value)} />
          {(from || to) && <button type="button" className="btn btn-outline !py-1 text-xs" onClick={() => { setFrom(''); setTo(''); }}>ทั้งปีงบ</button>}
          <span className="flex-1" />
          <button type="button" disabled={!all} className="btn btn-outline !py-1.5 text-xs" onClick={copy}><Copy className="h-4 w-4" /> คัดลอก</button>
          <button type="button" disabled={!all} className="btn btn-primary !py-1.5 text-xs" onClick={print}><Printer className="h-4 w-4" /> พิมพ์รายงาน</button>
        </div>
        <div role="tablist" aria-label="กลุ่มผลคัดกรอง" className="flex flex-wrap gap-1.5">{TABS.map(([k, t]) => <button key={k} role="tab" aria-selected={tab === k} type="button" onClick={() => setTab(k)} className={`rounded-full px-3 py-1.5 text-xs font-bold ring-1 transition ${tab === k ? 'bg-slate-800 text-white ring-slate-800' : 'bg-white text-slate-600 ring-slate-200'}`}>{t}</button>)}</div>
        {!all ? <div className="rounded-xl bg-slate-100 p-4 text-center text-slate-500">ไม่มีผลคัดกรองในช่วงนี้</div> : (<>
          <div className="overflow-x-auto rounded-xl ring-1 ring-slate-200"><table className="w-full text-xs"><thead className="bg-slate-50"><tr><th className="p-2 text-left">หมู่บ้าน</th><th className="p-2">รวม</th><th className="p-2 text-emerald-700">ปกติ</th><th className="p-2 text-amber-700">เสี่ยง</th><th className="p-2 text-red-700">สงสัย/ส่งต่อ</th></tr></thead><tbody>{byVil.map(([no, g]) => <tr key={no} className="border-t text-center"><td className="p-2 text-left font-semibold">หมู่ {no} {vname(no)}</td><td className="p-2">{g.normal.length + g.risk.length + g.suspect.length}</td><td className="p-2">{g.normal.length}</td><td className="p-2 font-bold text-amber-700">{g.risk.length}</td><td className="p-2 font-bold text-red-700">{g.suspect.length}</td></tr>)}<tr className="border-t bg-slate-50 text-center font-bold"><td className="p-2 text-left">รวม</td><td>{all}</td><td>{tot.normal}</td><td>{tot.risk}</td><td>{tot.suspect}</td></tr></tbody></table></div>
          {byVil.map(([no, g]) => (
            <section key={no} className="space-y-2">
              <h3 className="flex items-center gap-2 text-base font-extrabold"><span className="grid h-8 w-8 place-items-center rounded-xl bg-gradient-to-br from-teal-500 to-emerald-500 text-white"><MapPinned className="h-4 w-4" /></span>หมู่ {no} {vname(no)}</h3>
              {['normal', 'risk', 'suspect'].filter(show).map((k) => (
                <div key={k} className={`rounded-xl p-2.5 ring-1 ${TONE[k]}`}>
                  <div className="mb-1 flex items-center gap-2 font-bold"><span className={`h-3 w-3 rounded-full ${DOT[k]}`} />{LBL[k]} {g[k].length} ราย</div>
                  {g[k].length ? <ol className="space-y-1">{g[k].map((r, i) => <li key={r.id} className="rounded-lg bg-white/80 px-2.5 py-1.5"><b>{i + 1}. {r.name}</b> <span className="text-xs text-slate-500">{r.age} ปี · {fmtDate(r.screenDate)}</span>{k !== 'normal' && <div className="text-xs"><b>เสี่ยงจาก:</b> {reasonsOf(r).join(' · ') || '-'}</div>}</li>)}</ol> : <div className="text-xs opacity-70">ไม่มี</div>}
                </div>
              ))}
            </section>
          ))}
        </>)}
        {msg && <div className="text-xs text-slate-600" role="status">{msg}</div>}
      </div>
    </Modal>
  );
}
