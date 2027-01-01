// เครื่องมือรายงาน NCD: ส่งออก Excel (ทั้งหมด / แยกรายหมู่บ้าน / ใบรหัสสำหรับคีย์ JHCIS) และหน้าต่าง "นำเข้า JHCIS"
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { deleteField, doc, onSnapshot, serverTimestamp, setDoc, writeBatch } from 'firebase/firestore';
import { useAuth } from '../../context/AuthContext';
import { normalizeRole } from '../../lib/roles';
import ImportReports from './ImportReports';
import SyncNowButton from '../../components/SyncNowButton';
import { ScreenerDefaultButton, ScreenerSelect, useJhcisStaff, lastScreener, rememberScreener, staffLabel } from '../../lib/jhcisStaff';
import { CheckCircle2, ClipboardList, DatabaseZap, Download, FileSpreadsheet, FileText, MapPinned, Send, User } from 'lucide-react';
import { db } from '../../firebase';
import { todayStr } from '../../lib/thai';
import { Modal } from '../../components/ui';
import { classify2Q, feeStatus, ppCodes } from '../../lib/ncdScreen';
import { openNcdFormPrint } from '../../lib/ncdFormPrint';
import { openNcdRosterPrint } from '../../lib/ncdRosterPrint';
import { ncdTargetStatus } from '../../lib/ncdPublic';
import { ageFromBirth } from '../../lib/ncdScreen';

export const OVL = { normal: 'ปกติ', risk: 'กลุ่มเสี่ยง', suspect: 'สงสัย/ส่งต่อ' };

// ปีงบประมาณ (เริ่ม 1 ต.ค.)
export const fyStartOf = (d = new Date()) => `${d.getMonth() + 1 >= 10 ? d.getFullYear() : d.getFullYear() - 1}-10-01`;

const rowMap = (r) => ({
  วันที่คัดกรอง: r.screenDate, ชื่อสกุล: r.name, เลขบัตร: r.cid, เพศ: r.sex === 'M' ? 'ชาย' : 'หญิง', อายุ: r.age, กลุ่มอายุ: r.ageGroup, หมู่: r.villageNo, บ้านเลขที่: r.houseNo || '',
  BMI: r.bmi ?? '', รอบเอว: r.waist, ความดันเฉลี่ย: r.bpSys ? `${r.bpSys}/${r.bpDia}` : '', น้ำตาล: r.glucose, อดอาหาร: r.glucose === '' ? '' : r.fasting ? 'ใช่' : 'ไม่',
  '2Q': r.q2a === '' || r.q2a == null ? '' : r.q2a || r.q2b ? 'ผิดปกติ' : 'ปกติ', 'ST-5': r.st5 ?? '', สารเสพติด: r.drug === 'yes' ? 'ใช้' : r.drug === 'no' ? 'ไม่ใช้' : '',
  'CVD risk %': r.cvdRisk ?? '', TC: r.tc ?? '', HDL: r.hdl ?? '', สรุปผล: OVL[r.overall] || '', ปัจจัยเสี่ยง: (r.risks || []).join(', '),
  ผู้คัดกรอง: r.screenedBy || '', สถานะตรวจสอบ: r.source === 'asm' ? (r.review === 'approved' ? 'ตรวจแล้ว' : 'รอตรวจสอบ') : 'เจ้าหน้าที่บันทึก',
  สถานะJHCIS: r.jhcis === 'done' ? 'ส่งแล้ว' : r.jhcis === 'queued' ? 'อยู่ในคิวส่ง' : 'รอส่ง', 'พร้อมคิด 12001': feeStatus(r).eligible ? 'ใช่' : '',
});

// ใบรหัสสำหรับคีย์ใน JHCIS (ตามเอกสารอบรม สปสช. ข้อ 20): วินิจฉัย + Specialpp + ค่าบริการ
const jhcisSheet = (r) => {
  const fee = feeStatus(r);
  const dx = ['Z00.0', 'Z13.3', 'Z13.6', 'Z71.3'];
  return {
    วันที่รับบริการ: r.screenDate, เลขบัตร: r.cid, ชื่อสกุล: r.name, อายุ: r.age, หมู่: r.villageNo, บ้านเลขที่: r.houseNo || '',
    'ความดัน (ตัวบน/ตัวล่าง)': r.sbp1 ? `${r.sbp1}/${r.dbp1}` : '', น้ำหนัก: r.weight, ส่วนสูง: r.height, รอบเอว: r.waist, 'น้ำตาล DTX/FBS': r.glucose,
    'ผล 2Q': classify2Q(r.q2a, r.q2b)?.label || '', 'ST-5': r.st5 ?? '', สารเสพติด: r.drug === 'yes' ? 'ใช้' : r.drug === 'no' ? 'ไม่ใช้' : '', อาการสำคัญ: 'คัดกรองและประเมินปัจจัยเสี่ยงต่อสุขภาพ/สุขภาพจิต',
    'วินิจฉัย (ICD-10)': dx.join(', '), 'Specialpp': ppCodes(r).join(', '), 'ค่าบริการ 12001 (100 บาท)': fee.eligible ? 'คีย์ได้' : fee.note || `ยังขาด: ${fee.missing.join(', ')}`, ให้คำปรึกษา: (r.counsel || []).join(', '), หมายเหตุ: r.note || '',
  };
};

const sheetName = (t) => String(t).replace(/[\\/?*[\]:]/g, ' ').slice(0, 31);

export async function exportWorkbook(kind, rows, villages, target, fy, fname) {
  const XLSX = await import('xlsx'); const wb = XLSX.utils.book_new();
  const add = (name, data) => XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(data.length ? data : [{ ข้อมูล: 'ไม่มีรายการ' }]), sheetName(name));
  const vname = (no) => (villages || []).find((v) => v.no === String(no))?.name || '';
  if (kind === 'jhcis') { add('ใบรหัสคีย์ JHCIS', rows.map(jhcisSheet)); XLSX.writeFile(wb, `ncd-jhcis-keysheet-${todayStr()}.xlsx`); return; }
  if (kind === 'village') {
    const nos = [...new Set([...(villages || []).map((v) => v.no), ...rows.map((r) => String(r.villageNo || ''))])].filter(Boolean).sort((a, b) => Number(a) - Number(b));
    add('สรุปรายหมู่บ้าน', nos.map((no) => { const l = rows.filter((r) => String(r.villageNo) === no); const t = target?.byMoo?.[no]; const f = l.filter((r) => String(r.screenDate) >= fy).length; return { หมู่: no, ชื่อหมู่บ้าน: vname(no), 'เป้าหมาย 15–59 ปี': t?.total ?? '', 'ทำแล้วใน JHCIS (ปีงบนี้)': t?.done ?? '', 'บันทึกในแอป (ปีงบนี้)': f, 'ร้อยละโดยประมาณ': t?.total ? Math.min(100, Math.round((((t.done || 0) + f) / t.total) * 1000) / 10) : '', ปกติ: l.filter((r) => r.overall === 'normal').length, กลุ่มเสี่ยง: l.filter((r) => r.overall === 'risk').length, สงสัยส่งต่อ: l.filter((r) => r.overall === 'suspect').length, รอตรวจสอบ: l.filter((r) => r.source === 'asm' && r.review !== 'approved').length }; }));
    nos.forEach((no) => add(`ม.${no} ${vname(no)}`, rows.filter((r) => String(r.villageNo) === no).map(rowMap)));
    const none = rows.filter((r) => !r.villageNo); if (none.length) add('ไม่ระบุหมู่', none.map(rowMap));
    XLSX.writeFile(wb, `ncd-screening-by-village-${todayStr()}.xlsx`); return;
  }
  add('คัดกรอง NCD', rows.map(rowMap)); XLSX.writeFile(wb, `${fname || `ncd-screening-${todayStr()}`}.xlsx`);
}

const Opt = ({ icon: Icon, title, desc, onClick, busy, tone }) => (
  <button type="button" onClick={onClick} disabled={busy} className="group flex w-full items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3 text-left shadow-sm transition hover:border-emerald-400 hover:shadow disabled:opacity-60">
    <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-xl text-white shadow ${tone}`}><Icon className="h-6 w-6" /></span>
    <span className="min-w-0 flex-1"><span className="block font-bold text-slate-800">{title}</span><span className="block text-xs text-slate-500">{desc}</span></span>
    <Download className="h-5 w-5 text-slate-400 group-hover:text-emerald-600" />
  </button>
);

// เมนูรายงาน: Excel / PDF แบบฟอร์ม / ฟอร์มเปล่า / ใบรหัส JHCIS — ส่งออกได้ทั้งภาพรวม รายหมู่บ้าน และรายบุคคล
export function ExportModal({ rows, filtered, villages, target, onClose }) {
  const [busy, setBusy] = useState(''); const [err, setErr] = useState('');
  const [vil, setVil] = useState(''); const [pq, setPq] = useState('');
  const fy = fyStartOf();
  const nos = useMemo(() => [...new Set([...(villages || []).map((v) => v.no), ...rows.map((r) => String(r.villageNo || ''))])].filter(Boolean).sort((a, b) => Number(a) - Number(b)), [villages, rows]);
  const vname = (no) => (villages || []).find((v) => v.no === String(no))?.name || '';
  const vRows = useMemo(() => (vil ? rows.filter((r) => String(r.villageNo) === vil) : []), [rows, vil]);
  const people = useMemo(() => { const k = pq.trim(); if (!k) return []; return rows.filter((r) => `${r.name} ${r.cid}`.includes(k)).slice(0, 8); }, [rows, pq]);
  const [rv, setRv] = useState('');
  // รายชื่อกลุ่มเป้าหมาย ทำแล้ว / ยังไม่ทำ (ดึงจากเซิร์ฟเวอร์: จับคู่รายชื่อเป้าหมายกับ JHCIS + ผลคัดกรองในแอป ปีงบนี้)
  const roster = async (which, how) => {
    setBusy(`r-${which}-${how}`); setErr('');
    try {
      // ดึงรายหมู่ทีละหมู่แล้วใส่หมู่ที่ให้ทุกคน (กันกรณีข้อมูลจากเซิร์ฟเวอร์ไม่มีหมู่ที่ → รายงานจะแยกรายหมู่บ้านได้)
      const vs = rv ? [rv] : nos;
      const parts = await Promise.all(vs.map((no) => ncdTargetStatus({ v: no }).catch(() => ({ people: [] })).then((r) => ({ ...r, people: (r.people || []).map((p) => ({ ...p, moo: p.moo || p.villageNo || no })) }))));
      const st = { ...(parts[0] || {}), people: parts.flatMap((r) => r.people) }; const byId = Object.fromEntries(rows.map((r) => [r.id, r]));
      const list = (st.people || []).filter((p) => (which === 'done' ? p.status : !p.status));
      const scope = rv ? `ม.${rv} ${vname(rv)}` : 'ทุกหมู่บ้าน';
      if (!list.length) { setErr(which === 'done' ? 'ยังไม่มีผู้ที่ทำแล้วในขอบเขตนี้' : 'ไม่มีผู้ที่ยังไม่ทำในขอบเขตนี้ (หรือยังไม่ได้ซิงก์รายชื่อเป้าหมาย)'); return; }
      if (how === 'form') { const rs = list.map((p) => byId[p.appId]).filter(Boolean); if (!rs.length) { setErr('ผู้ที่ทำแล้วเป็นการทำใน JHCIS เดิม ไม่มีผลละเอียดในระบบนี้ จึงพิมพ์ตามแบบฟอร์มไม่ได้'); return; } openNcdFormPrint(rs); return; }
      const rec = (p) => (p.appId ? byId[p.appId] : null);
      const base = (p) => ({ 'ชื่อ-สกุล': p.name, บ้านเลขที่: p.hno || '', หมู่ที่: p.moo, เพศ: p.sex === 'M' ? 'ชาย' : 'หญิง', อายุ: ageFromBirth(p.birth) ?? '', 'เลขบัตร (ปิดบัง)': p.mask || '' });
      const data = list.map((p) => { const r = rec(p); return which === 'done'
        ? { ...base(p), ทำที่: p.jh ? 'JHCIS' : 'บันทึกในแอป', วันที่คัดกรอง: r?.screenDate || '', สรุปผล: r ? OVL[r.overall] || '' : '', ความดัน: r?.bpSys ? `${r.bpSys}/${r.bpDia}` : '', น้ำตาล: r?.glucose ?? '', BMI: r?.bmi ?? '', ผู้คัดกรอง: r?.screenedBy || r?.asmName || '' }
        : { ...base(p), 'อยู่ในพื้นที่หรือไม่': '☐ อยู่ในพื้นที่\n☐ ไม่อยู่เกิน 6 เดือน', 'คัดกรองครั้งนี้วันที่': '', 'ลายมือชื่อรับบริการ': '' }; });
      const label = which === 'done' ? 'ผู้ที่ทำแล้ว' : 'ผู้ที่ยังไม่ทำ';
      if (how === 'xlsx') { const XLSX = await import('xlsx'); const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(data), sheetName(label)); XLSX.writeFile(wb, `ncd-${which}-${rv ? `moo${rv}` : 'all'}-${todayStr()}.xlsx`); return; }
      const head = Object.keys(data[0]);
      const vnames = Object.fromEntries(nos.map((no) => [no, vname(no)]));
      const W = which === 'done' ? [6, 15, 8, 5, 5, 5, 12, 8, 9, 9, 7, 6, 5, 8] : [6, 17, 8, 5, 5, 5, 13, 16, 11, 14];
      openNcdRosterPrint({ title: `ทะเบียน${which === 'done' ? 'ผู้ที่คัดกรองแล้ว' : 'ผู้ที่ยังไม่ได้รับการคัดกรอง'} NCD`, sub: `${scope} · ปีงบประมาณเริ่ม ${st.fy} · รายชื่อเป้าหมาย ณ ${st.asOf || '-'}`, head, rows: data.map((d) => head.map((h) => d[h])), widths: W.slice(0, head.length + 1), vnames, kind: which });
    } catch (e) { setErr(e.message || 'ดึงรายชื่อไม่สำเร็จ'); } finally { setBusy(''); }
  };
  const run = async (kind, data, fname) => { setBusy(`${kind}${fname || ''}`); setErr(''); try { await exportWorkbook(kind, data, villages, target, fy, fname); } catch (e) { setErr(e.message || 'ส่งออกไม่สำเร็จ'); } finally { setBusy(''); } };
  const H = ({ children }) => <div className="pt-1 text-xs font-bold uppercase tracking-wide text-slate-500">{children}</div>;
  const BT = { x: 'bg-gradient-to-br from-emerald-400 to-teal-500', p: 'bg-gradient-to-br from-rose-400 to-red-500', f: 'bg-gradient-to-br from-sky-400 to-blue-500', k: 'bg-gradient-to-br from-violet-400 to-purple-500' };
  const Btn = ({ kind = 'x', emoji, children, onClick, disabled }) => <button type="button" className={`inline-flex w-full items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-sm font-bold text-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:translate-y-0 ${BT[kind]}`} disabled={disabled} onClick={onClick}><span aria-hidden="true">{emoji}</span> {children}</button>;
  return (
    <Modal title="รายงาน NCD" onClose={onClose} footer={<button className="btn btn-outline" onClick={onClose}>ปิด</button>}>
      <div className="space-y-3">
        <ImportAll rows={rows} compact />
        <H>📊 ภาพรวม</H>
        <Opt icon={FileSpreadsheet} tone="bg-gradient-to-br from-emerald-500 to-teal-600" title="Excel — ทั้งหมด" desc={`ตามตัวกรองที่เลือกอยู่ตอนนี้ ${filtered.length} รายการ · 1 ชีต`} busy={busy === 'all'} onClick={() => run('all', filtered)} />
        <Opt icon={MapPinned} tone="bg-gradient-to-br from-sky-500 to-blue-600" title="Excel — แยกรายหมู่บ้านทุกหมู่" desc={`สรุปความครอบคลุมรายหมู่ + 1 ชีตต่อหมู่บ้าน (ข้อมูลทั้งหมด ${rows.length} รายการ)`} busy={busy === 'village'} onClick={() => run('village', rows)} />
        <Opt icon={FileText} tone="bg-gradient-to-br from-rose-400 to-red-500" title="PDF แบบฟอร์ม — ตามตัวกรอง" desc={`พิมพ์แบบฟอร์มการตรวจสุขภาพประชาชนจากผลคัดกรอง ${filtered.length} ราย`} busy={false} onClick={() => filtered.length && openNcdFormPrint(filtered)} />
        <Opt icon={FileText} tone="bg-gradient-to-br from-slate-400 to-slate-600" title="PDF ฟอร์มเปล่า" desc="แบบฟอร์มเปล่าสำหรับให้ อสม. กรอกด้วยมือ" busy={false} onClick={() => openNcdFormPrint([], { blank: true })} />
        <Opt icon={ClipboardList} tone="bg-gradient-to-br from-violet-500 to-purple-600" title="ใบรหัสสำหรับคีย์ JHCIS" desc="ค่าที่วัด รหัสวินิจฉัย Specialpp และ 12001 ของรายการที่เลือกในตัวกรอง" busy={busy === 'jhcis'} onClick={() => run('jhcis', filtered)} />

        <div className="border-t pt-3"><H>👥 รายชื่อกลุ่มเป้าหมาย: ทำแล้ว / ยังไม่ทำ</H>
          <select aria-label="ขอบเขตหมู่บ้านของรายชื่อ" className="input mt-1" value={rv} onChange={(e) => setRv(e.target.value)}><option value="">ทุกหมู่บ้าน</option>{nos.map((no) => <option key={no} value={no}>ม.{no} {vname(no)}</option>)}</select>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-2"><div className="mb-1 text-sm font-bold text-emerald-800">ผู้ที่ทำแล้ว</div><div className="grid grid-cols-2 gap-1.5">
              <Btn kind="x" emoji="📊" disabled={!!busy} onClick={() => roster('done', 'xlsx')}>Excel</Btn><Btn kind="p" emoji="📄" disabled={!!busy} onClick={() => roster('done', 'pdf')}>PDF รายชื่อ</Btn><div className="col-span-2"><Btn kind="f" emoji="📝" disabled={!!busy} onClick={() => roster('done', 'form')}>PDF ตามแบบฟอร์ม</Btn></div></div></div>
            <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-2"><div className="mb-2 text-sm font-bold text-rose-800">⏳ ผู้ที่ยังไม่ทำ</div><div className="grid grid-cols-2 gap-1.5">
              <Btn kind="x" emoji="📊" disabled={!!busy} onClick={() => roster('todo', 'xlsx')}>Excel</Btn><Btn kind="p" emoji="📄" disabled={!!busy} onClick={() => roster('todo', 'pdf')}>PDF รายชื่อ</Btn></div></div>
          </div>
          <p className="mt-1 text-xs text-slate-500">ทำแล้ว = ทำใน JHCIS หรือบันทึกในแอปปีงบนี้ · “PDF ตามแบบฟอร์ม” พิมพ์เฉพาะคนที่มีผลคัดกรองในระบบนี้ (คนที่ทำใน JHCIS เดิมไม่มีผลละเอียด)</p>
        </div>

        <div className="border-t pt-3"><H>🏘️ รายหมู่บ้าน</H>
          <select aria-label="เลือกหมู่บ้าน" className="input mt-1" value={vil} onChange={(e) => setVil(e.target.value)}><option value="">เลือกหมู่บ้าน…</option>{nos.map((no) => <option key={no} value={no}>ม.{no} {vname(no)} ({rows.filter((r) => String(r.villageNo) === no).length} ราย)</option>)}</select>
          <div className="mt-2 grid gap-2 sm:grid-cols-3">
            <Btn kind="x" emoji="📊" disabled={!vRows.length || !!busy} onClick={() => run('all', vRows, `ncd-moo${vil}-${todayStr()}`)}>Excel หมู่นี้ ({vRows.length})</Btn>
            <Btn kind="p" emoji="📄" disabled={!vRows.length} onClick={() => openNcdFormPrint(vRows)}>PDF แบบฟอร์มหมู่นี้ ({vRows.length})</Btn>
            <Btn kind="k" emoji="📋" disabled={!vRows.length || !!busy} onClick={() => run('jhcis', vRows)}>ใบรหัส JHCIS หมู่นี้</Btn>
          </div>
        </div>

        <div className="border-t pt-3"><H>🧑 รายบุคคล</H>
          <input aria-label="ค้นหาชื่อหรือเลขบัตร" className="input mt-1" placeholder="พิมพ์ชื่อ หรือเลขบัตร" value={pq} onChange={(e) => setPq(e.target.value)} autoComplete="off" />
          <ul className="mt-2 space-y-1">
            {people.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-2 rounded-xl border p-2 text-sm">
                <User className="h-4 w-4 text-slate-400" />
                <div className="min-w-0 flex-1"><b>{r.name}</b><div className="text-xs text-slate-500">ม.{r.villageNo || '-'} · {r.screenDate} · {OVL[r.overall] || ''}</div></div>
                <div className="w-20"><Btn kind="p" emoji="📄" onClick={() => openNcdFormPrint([r])}>PDF</Btn></div>
                <div className="w-24"><Btn kind="x" emoji="📊" disabled={!!busy} onClick={() => run('all', [r], `ncd-${String(r.cid || r.id).slice(-6)}-${r.screenDate}`)}>Excel</Btn></div>
              </li>))}
            {pq.trim() && !people.length && <li className="p-2 text-center text-xs text-slate-500">ไม่พบรายชื่อที่ตรงกัน</li>}
          </ul>
        </div>
        {err && <div className="rounded-lg bg-red-50 p-2 text-sm text-red-700" role="alert">{err}</div>}
      </div>
    </Modal>
  );
}

// "นำเข้า JHCIS": เฟสนี้ยังไม่เขียนลงฐาน JHCIS — จัดคิวรายการที่ตรวจแล้ว + ดาวน์โหลดใบรหัสไปคีย์เอง; ตัวเขียนกลับอัตโนมัติจะตามมาหลังทดสอบบนฐานสำเนา
// ปุ่มเดียวทำครบ: ดึงรายชื่อเจ้าหน้าที่ + ส่งเข้าคิว + ลงฐาน JHCIS (NCD และโครงการสาวไทยแก้มแดง) · ตั้ง "นำเข้าอัตโนมัติ" ครั้งเดียวได้ — ไม่ต้องจำว่าต้องกดอะไร
// หาผู้ใช้ JHCIS จากชื่อ-สกุลที่โครงการกำหนด (ไม่นับคำนำหน้า) — ใช้กับโครงการที่ลงเจ้าหน้าที่ผู้ให้บริการตายตัว
const findStaffByName = (all, name) => { const t = String(name || '').replace(/^(นางสาว|น\.ส\.|นาง|นาย)\s*/, '').split(/\s+/).filter(Boolean); return t.length ? (all || []).find((x) => t.every((w) => String(x.name || x.personName || '').includes(w))) || null : null; };
export function ImportAll({ rows, compact = false, defaultName = '', pickSp = null, force = false }) {
  const staff = useJhcisStaff(); const { profile } = useAuth(); const isSuper = normalizeRole(profile?.role) === 'super_admin';
  const [auto, setAuto] = useState(null); const [aerr, setAerr] = useState('');
  useEffect(() => onSnapshot(doc(db, 'settings', 'ncdAuto'), (d) => setAuto(d.exists() ? d.data() : {}), () => setAuto({})), []);
  const fx = defaultName ? findStaffByName(staff.all, defaultName) : null;
  const sp = pickSp || fx || (defaultName ? null : (staff.list || []).find((x) => x.username === (lastScreener() || staff.def)) || (staff.list || []).find((x) => x.username === staff.def));
  const pend = rows.filter((r) => r.jhcis !== 'done');
  const toQueue = pend.filter((r) => r.jhcis !== 'queued' && (r.source !== 'asm' || r.review === 'approved'));
  const errs = pend.filter((r) => r.jhcis === 'error');
  const before = async () => {
    const todo = [...toQueue.filter((r) => r.jhcis !== 'error'), ...errs];
    if (force) pend.filter((r) => r.jhcis === 'queued' && (r.source !== 'asm' || r.review === 'approved')).forEach((r) => todo.push(r)); // ที่อยู่ในคิวแต่ยังไม่ลงฐาน ก็เปลี่ยนผู้ให้บริการให้ด้วย
    for (let i = 0; i < todo.length; i += 400) {
      const b = writeBatch(db);
      todo.slice(i, i + 400).forEach((r) => { const u = { jhcis: 'queued', queuedAt: serverTimestamp(), jhcisError: deleteField() }; if (sp && (force || !r.screener?.username)) u.screener = { username: sp.username, name: sp.personName || sp.name || '', provider: sp.provider || '' }; b.update(doc(db, 'ncdScreenings', r.id), u); });
      await b.commit();
    }
  };
  const toggle = async () => { setAerr(''); try { await setDoc(doc(db, 'settings', 'ncdAuto'), { enabled: !auto?.enabled, by: profile?.email || '', at: serverTimestamp() }, { merge: true }); } catch (e) { setAerr(e.code === 'permission-denied' ? 'เฉพาะ Super Admin เปิด/ปิดโหมดอัตโนมัติได้' : e.message); } };
  return (
    <div className="space-y-2 rounded-xl bg-emerald-50 p-3 ring-1 ring-emerald-200">
      <div className="font-semibold text-emerald-900">🚀 นำเข้า JHCIS ครบในปุ่มเดียว</div>
      <SyncNowButton kinds={['staffsync', 'ncdimport']} label={`ทำทั้งหมด: ดึงรายชื่อ + ลงฐาน JHCIS (${pend.length} ราย)`} doneText="ลงฐาน JHCIS ล่าสุด" before={before} />
      {!compact && <p className="text-xs text-emerald-900">ปุ่มนี้ใส่ผู้คัดกรอง → ส่งเข้าคิว → สั่งเครื่อง JHCIS เขียนลงฐาน (NCD + สาวไทยแก้มแดง) ให้ในครั้งเดียว ต้องเปิด run-watch.bat ค้างไว้ที่เครื่อง JHCIS (รายการของ อสม. ต้องผ่าน “ตรวจแล้ว” ก่อน)</p>}
      <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg bg-white p-2.5 ring-1 ring-emerald-100">
        <input type="checkbox" className="h-5 w-5" checked={!!auto?.enabled} onChange={toggle} disabled={!auto} />
        <span className="text-sm"><b>นำเข้าอัตโนมัติ</b> — ตั้งครั้งเดียว ระบบส่งเข้าคิวและลงฐาน JHCIS ให้เองทุก 2 นาที (เฉพาะรายการที่ตรวจแล้ว มีเลขบัตร 13 หลัก ใช้ผู้คัดกรองเริ่มต้น)</span>
      </label>
      {auto?.enabled && <p className="text-xs text-emerald-800">โหมดอัตโนมัติเปิดอยู่{auto.lastRunAt?.toDate ? ` · ตรวจล่าสุด ${auto.lastRunAt.toDate().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })} น.` : ''} · ถ้าไม่มีผู้คัดกรองเริ่มต้น จะลงด้วยผู้ใช้ระบบ</p>}
      {aerr && <p className="text-xs text-red-600" role="alert">{aerr}</p>}
    </div>
  );
}

const sameDay = (ts) => { try { const d = ts?.toDate ? ts.toDate() : ts ? new Date(ts) : null; return !!d && d.toDateString() === new Date().toDateString(); } catch { return false; } };
const fmtC = (c) => String(c || '').replace(/^(\d)(\d{4})(\d{5})(\d{2})(\d)$/, '$1-$2-$3-$4-$5');
const tsDate = (ts) => { try { const d = ts?.toDate ? ts.toDate() : ts ? new Date(ts) : null; return d && !Number.isNaN(d.getTime()) ? d : null; } catch { return null; } };
const fmtDT = (ts) => { const d = tsDate(ts); return d ? d.toLocaleString('th-TH', { day: 'numeric', month: 'short', year: '2-digit', hour: '2-digit', minute: '2-digit' }) : '-'; };
// สรุปผลนำเข้า JHCIS: สำเร็จ/ไม่สำเร็จ + รายชื่อผู้ถูกนำเข้า (วันนี้ / ทั้งหมดที่เคยนำเข้า)
function ImportSummary({ rows }) {
  const [tab, setTab] = useState('today'); const [q, setQ] = useState(''); const [copied, setCopied] = useState('');
  const done = useMemo(() => rows.filter((r) => r.jhcis === 'done').sort((a, b) => (tsDate(b.jhcisAt)?.getTime() || 0) - (tsDate(a.jhcisAt)?.getTime() || 0)), [rows]);
  const today = done.filter((r) => sameDay(r.jhcisAt)); const fail = rows.filter((r) => r.jhcis === 'error');
  const base = tab === 'today' ? today : tab === 'all' ? done : fail;
  const list = q.trim() ? base.filter((r) => `${r.name || ''} ${r.cid || ''}`.includes(q.trim())) : base;
  const copy = async () => {
    const t = list.map((r, i) => `${i + 1}. ${r.name || '-'}\t${r.cid || ''}\t${r.villageNo ? `ม.${r.villageNo}` : ''}\t${r.jhcis === 'error' ? `ผิดพลาด: ${r.jhcisError || '-'}` : `${fmtDT(r.jhcisAt)}${r.jhcisVisitno ? ` visit ${r.jhcisVisitno}` : ''}`}`).join('\n');
    try { await navigator.clipboard.writeText(t); setCopied(`คัดลอก ${list.length} รายชื่อแล้ว`); } catch { setCopied('คัดลอกไม่ได้'); }
  };
  const Tab = ({ k, l, n, c }) => <button type="button" onClick={() => setTab(k)} className={`rounded-lg px-3 py-1.5 text-xs font-bold ring-1 ${tab === k ? `${c} ring-transparent text-white` : 'bg-white text-slate-600 ring-slate-200'}`}>{l} {n}</button>;
  return (
    <div className="space-y-2 rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200">
      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="rounded-lg bg-emerald-100 p-2 text-emerald-800"><div className="text-xl font-extrabold tabular-nums">{today.length}</div><div className="text-[11px]">สำเร็จวันนี้</div></div>
        <div className="rounded-lg bg-emerald-50 p-2 text-emerald-700"><div className="text-xl font-extrabold tabular-nums">{done.length}</div><div className="text-[11px]">สำเร็จทั้งหมดสะสม</div></div>
        <div className={`rounded-lg p-2 ${fail.length ? 'bg-red-100 text-red-800' : 'bg-slate-100 text-slate-500'}`}><div className="text-xl font-extrabold tabular-nums">{fail.length}</div><div className="text-[11px]">ไม่สำเร็จ (ค้างผิดพลาด)</div></div>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        <Tab k="today" l="นำเข้าวันนี้" n={today.length} c="bg-emerald-600" /><Tab k="all" l="ทั้งหมดที่เคยนำเข้า" n={done.length} c="bg-teal-600" /><Tab k="fail" l="ไม่สำเร็จ" n={fail.length} c="bg-red-600" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="ค้นหาชื่อ/เลขบัตร" className="ml-auto w-36 rounded-lg border border-slate-300 px-2 py-1 text-xs" />
        <button type="button" onClick={copy} className="btn btn-outline !py-1 text-xs">คัดลอกรายชื่อ</button>
      </div>
      {copied && <div className="text-xs text-emerald-700" role="status">{copied}</div>}
      {list.length === 0 ? <div className="py-3 text-center text-xs text-slate-500">ไม่มีรายการ</div> : (
        <ul className="max-h-64 space-y-1 overflow-y-auto text-xs">
          {list.slice(0, 500).map((r, i) => <li key={r.id} className={`rounded-lg bg-white p-2 ring-1 ${r.jhcis === 'error' ? 'ring-red-200' : 'ring-slate-100'}`}>
            <div className="flex flex-wrap items-baseline gap-x-2"><span className="text-slate-400">{i + 1}.</span><b>{r.name || '-'}</b><span className="font-mono text-slate-500">{fmtC(r.cid) || 'ไม่มีเลขบัตร'}</span>{r.villageNo ? <span className="text-slate-500">ม.{r.villageNo}</span> : null}{r.program === 'iron' ? <span className="rounded bg-pink-100 px-1 text-pink-700">แก้มแดง</span> : null}</div>
            <div className={r.jhcis === 'error' ? 'text-red-700' : 'text-slate-500'}>{r.jhcis === 'error' ? `ผิดพลาด: ${r.jhcisError || '-'}` : `นำเข้า ${fmtDT(r.jhcisAt)}${r.jhcisVisitno ? ` · visit ${r.jhcisVisitno}` : ''}`}</div>
          </li>)}
        </ul>
      )}
      {list.length > 500 && <div className="text-[11px] text-slate-500">แสดง 500 รายการแรก จาก {list.length} (ใช้ช่องค้นหาเพื่อกรอง)</div>}
    </div>
  );
}
export function JhcisModal({ rows, onClose, onAuthen, defaultName = '', forceScreener = false, villages }) {
  const [rep, setRep] = useState(false); const [busy, setBusy] = useState(false); const [msg, setMsg] = useState(''); const [chk, setChk] = useState(false);
  const staff = useJhcisStaff(); const [scr, setScr] = useState(defaultName ? '' : lastScreener());
  // โครงการที่กำหนดเจ้าหน้าที่ให้บริการตายตัว (เช่น สาวไทยแก้มแดง) — หาจากรายชื่อผู้ใช้ JHCIS ตามชื่อ-สกุล
  const forced = useMemo(() => (defaultName ? findStaffByName(staff.all, defaultName) : null), [defaultName, staff.all]);
  const staffList = useMemo(() => (forced && !(staff.list || []).some((x) => x.username === forced.username) ? [...(staff.list || []), forced] : staff.list), [forced, staff.list]);
  const ready = useMemo(() => rows.filter((r) => r.jhcis !== 'done' && (r.source !== 'asm' || r.review === 'approved')), [rows]);
  const waiting = rows.filter((r) => r.jhcis !== 'done' && r.source === 'asm' && r.review !== 'approved');
  const toQueue = ready.filter((r) => r.jhcis !== 'queued'); const queued = ready.length - toQueue.length;
  const errs = rows.filter((r) => r.jhcis === 'error');
  const doneToday = rows.filter((r) => r.jhcis === 'done' && sameDay(r.jhcisAt)).length;
  const doneAll = rows.filter((r) => r.jhcis === 'done').length;
  const pending = rows.filter((r) => r.jhcis !== 'done'); // คงค้างทั้งหมด (ยังไม่เข้า JHCIS)
  const effScr = scr || forced?.username || staff.def; const sp = (staffList || []).find((x) => x.username === effScr);
  const noScr = toQueue.filter((r) => !r.screener?.username).length;
  // เตือน: รายการที่จะนำเข้าซึ่งวันที่ตรวจไม่ใช่วันนี้ → Authen/ปิดสิทธิ์วันนี้จะไม่ตรงวันที่ให้บริการ (เงื่อนไข สปสช.: ให้บริการ/Authen/ปิดสิทธิ์ต้องวันเดียวกัน)
  const stale = useMemo(() => { const t = todayStr(); return [...toQueue, ...errs].filter((r) => r.screenDate && String(r.screenDate).slice(0, 10) < t); }, [toQueue, errs]);
  const staleDays = useMemo(() => { const m = {}; stale.forEach((r) => { const d = String(r.screenDate).slice(0, 10); m[d] = (m[d] || 0) + 1; }); return Object.entries(m).sort(); }, [stale]);
  const reason = (r) => (r.jhcis === 'error' ? `ผิดพลาด: ${r.jhcisError || '-'}` : r.source === 'asm' && r.review !== 'approved' ? 'รอเจ้าหน้าที่ตรวจสอบ (อสม.)' : r.jhcis === 'queued' ? 'อยู่ในคิว — รอเครื่อง JHCIS รัน ncd-import.bat' : !r.cid || String(r.cid).length !== 13 ? 'ยังไม่ส่งเข้าคิว · ไม่มีเลขบัตร 13 หลัก (เขียนลง JHCIS ไม่ได้)' : 'ยังไม่ส่งเข้าคิว — กดนำเข้า JHCIS');
  // นำเข้า JHCIS ในปุ่มเดียว: ใส่ผู้คัดกรอง (เฉพาะรายการที่ยังไม่ระบุ) + เข้าคิวส่ง — เครื่อง JHCIS จะเขียนลงฐานตามคิวและแจ้งผลกลับ
  const importNow = async () => {
    setBusy(true); setMsg('');
    try {
      const todo = [...toQueue, ...errs];
      for (let i = 0; i < todo.length; i += 400) {
        const b = writeBatch(db);
        todo.slice(i, i + 400).forEach((r) => { const u = { jhcis: 'queued', queuedAt: serverTimestamp(), jhcisError: deleteField() }; if (sp && (forceScreener || !r.screener?.username)) u.screener = { username: sp.username, name: sp.personName || sp.name || '', provider: sp.provider || '' }; b.update(doc(db, 'ncdScreenings', r.id), u); });
        await b.commit();
      }
      if (sp && !defaultName) rememberScreener(sp.username);
      setMsg(`ส่งเข้าคิวนำเข้า JHCIS แล้ว ${todo.length} รายการ — เครื่อง JHCIS จะเขียนลงฐานเมื่อรัน ncd-import.bat`);
    } catch (e) { setMsg(e.message || 'ไม่สำเร็จ'); } finally { setBusy(false); }
  };
  // ปุ่ม "นำเข้า JHCIS ทันที": ใส่ผู้คัดกรอง + เข้าคิว แล้วสั่งให้เครื่อง JHCIS เขียนลงฐานจริงต่อเลย (ผ่านตัวรอรับคำสั่ง run-watch.bat)
  const queueThen = async () => {
    const todo = [...toQueue, ...errs];
    for (let i = 0; i < todo.length; i += 400) {
      const b = writeBatch(db);
      todo.slice(i, i + 400).forEach((r) => { const u = { jhcis: 'queued', queuedAt: serverTimestamp(), jhcisError: deleteField() }; if (sp && (forceScreener || !r.screener?.username)) u.screener = { username: sp.username, name: sp.personName || sp.name || '', provider: sp.provider || '' }; b.update(doc(db, 'ncdScreenings', r.id), u); });
      await b.commit();
    }
    if (sp) rememberScreener(sp.username);
  };
  const copyCids = async () => {
    const list = pending.filter((r) => String(r.cid || '').length === 13); const t = list.map((r) => r.cid).join('\n');
    try { await navigator.clipboard.writeText(t); setMsg(`คัดลอกเลขบัตร ${list.length} ราย (จากคงค้าง ${pending.length}${pending.length - list.length ? ` · ไม่มีเลขบัตร ${pending.length - list.length}` : ''}) แล้ว — นำไปกรอกใน QM smart เพื่อเปิดสิทธิ์ (ต้องได้รับความยินยอมจากผู้รับบริการ)`); }
    catch { setMsg('คัดลอกไม่ได้ — เปิดคิว Authen แล้วคัดลอกทีละราย'); }
  };
  return (
    <Modal title="นำเข้า JHCIS" onClose={onClose} wide footer={<button className="btn btn-outline" onClick={onClose}>ปิด</button>}>
      <div className="space-y-3 text-sm">
        <div className="grid grid-cols-2 gap-2 text-center sm:grid-cols-4">
          {[['นำเข้าสำเร็จวันนี้', doneToday, 'bg-emerald-50 text-emerald-700'], ['คงค้าง (ยังไม่เข้า JHCIS)', pending.length, pending.length ? 'bg-amber-50 text-amber-700' : 'bg-slate-50 text-slate-500'], ['อยู่ในคิว', queued, 'bg-sky-50 text-sky-700'], ['ผิดพลาด', errs.length, 'bg-red-50 text-red-700']].map(([l, v, t]) => <div key={l} className={`rounded-xl p-3 ${t}`}><div className="text-2xl font-extrabold tabular-nums">{v}</div><div className="text-xs">{l}</div></div>)}
        </div>
        <p className="text-xs text-slate-500">สำเร็จทั้งหมดสะสม {doneAll} ราย · คงค้างแยกเป็น พร้อมนำเข้า {toQueue.length} · รอตรวจสอบ อสม. {waiting.length} · อยู่ในคิว {queued} · ผิดพลาด {errs.length}</p>
        <div className="flex flex-wrap items-end gap-2"><div className="min-w-56 flex-1"><ScreenerSelect id="jh-screener" value={scr} onChange={setScr} list={staffList} err={staff.err} def={forced?.username || staff.def} />
          {defaultName && (forced ? <p className="mt-1 text-xs text-emerald-700">ผู้ให้บริการที่จะลง JHCIS: {staffLabel(forced)} (กำหนดตามโครงการ)</p> : staff.all && <p className="mt-1 text-xs text-amber-800">ไม่พบ “{defaultName}” ในรายชื่อผู้ใช้ JHCIS — รัน staff-sync.bat ที่เครื่อง JHCIS หรือเลือกเจ้าหน้าที่เอง</p>)}</div><ScreenerDefaultButton /></div>
        {noScr > 0 && <p className="text-xs text-slate-600">{sp ? `รายการที่ยังไม่ระบุผู้คัดกรอง ${noScr} รายการ จะใช้ ${staffLabel(sp)}` : `มี ${noScr} รายการที่ยังไม่ระบุผู้คัดกรอง — จะลงด้วยผู้ใช้เริ่มต้นของระบบ ถ้าไม่เลือก`}</p>}
        {doneAll > 0 && <div className="flex flex-wrap items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 p-3"><div className="min-w-0 flex-1"><div className="font-semibold text-indigo-900">📑 รายงานหลังนำเข้า JHCIS</div><div className="text-xs text-indigo-800">ผู้รับบริการวันนี้ · เปิดสิทธิ์และนำเข้าสำเร็จ · ผลคัดกรอง ปกติ/ผิดปกติ (พิมพ์/PDF/Excel)</div></div><button type="button" className="btn btn-primary !py-1.5 text-xs" onClick={() => setRep(true)}><FileText className="h-4 w-4" /> เปิดรายงาน</button></div>}
        {rep && <ImportReports rows={rows} villages={villages} onClose={() => setRep(false)} />}
        {stale.length > 0 && (
          <div className="rounded-xl border-2 border-red-300 bg-red-50 p-3 text-xs text-red-900" role="alert">
            <div className="text-sm font-bold">⚠️ มี {stale.length} รายที่วันที่ตรวจไม่ใช่วันนี้</div>
            <p className="mt-1">วันที่ตรวจ: {staleDays.map(([d, n]) => `${d.split('-').reverse().join('/')} (${n} ราย)`).join(' · ')}</p>
            <p className="mt-1">เงื่อนไข สปสช.: <b>ให้บริการ · เปิด Authen · ปิดสิทธิ์ และ Claim Code ต้องเป็นวันเดียวกัน</b> — ถ้านำเข้า JHCIS ตอนนี้ วิสิตจะเป็นวันที่ตรวจจริง แต่ Authen/ปิดสิทธิ์วันนี้จะไม่ตรงวัน อาจปิดสิทธิ์/เบิกไม่ได้ ควรตรวจสอบก่อนนำเข้า (ครั้งต่อไปให้ Authen และนำเข้าในวันที่ตรวจ)</p>
          </div>
        )}
        <ImportSummary rows={rows} />
        <ImportAll rows={rows} defaultName={defaultName} pickSp={forceScreener ? sp : null} force={forceScreener} />
        <button type="button" className="btn btn-outline w-full" disabled={busy || (!toQueue.length && !errs.length)} onClick={importNow}><Send className="h-4 w-4" /> {busy ? 'กำลังส่ง...' : `ส่งเข้าคิวอย่างเดียว (${toQueue.length + errs.length} รายการ) — ยังไม่ลงฐาน`}</button>
        {pending.length > 0 && (
          <div className="space-y-2 rounded-xl bg-amber-50 p-3 ring-1 ring-amber-200">
            <div className="font-semibold text-amber-900">มีรายการคงค้าง {pending.length} ราย</div>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn btn-outline !py-1.5 text-xs" onClick={() => setChk((v) => !v)}><CheckCircle2 className="h-4 w-4" /> {chk ? 'ซ่อนผลตรวจสอบ' : 'ตรวจสอบ'}</button>
              <button type="button" className="btn btn-primary !py-1.5 text-xs" disabled={busy || (!toQueue.length && !errs.length)} onClick={importNow}><Send className="h-4 w-4" /> นำเข้า</button>
              <button type="button" className="btn btn-outline !py-1.5 text-xs" onClick={copyCids}><ClipboardList className="h-4 w-4" /> คัดลอกเลขบัตร → ขอเปิดสิทธิ์ Authen</button>
              {onAuthen && <button type="button" className="btn btn-outline !py-1.5 text-xs" onClick={onAuthen}><User className="h-4 w-4" /> เปิดคิว Authen</button>}
            </div>
            {chk && <ul className="max-h-56 space-y-1 overflow-y-auto text-xs">{pending.slice(0, 200).map((r) => <li key={r.id} className="rounded-lg bg-white p-2 ring-1 ring-amber-100"><b>{r.name}</b> <span className="font-mono text-slate-500">{fmtC(r.cid) || 'ไม่มีเลขบัตร'}</span><div className="text-slate-600">{reason(r)}</div></li>)}{pending.length > 200 && <li className="text-slate-500">…และอีก {pending.length - 200} ราย</li>}</ul>}
          </div>
        )}
        {(doneToday > 0 || queued > 0) && (
          <div className="special-blink rounded-xl border-[3px] border-rose-500 bg-rose-50 p-3 text-xs text-rose-900">
            <div className="text-sm font-extrabold">🚨 ขั้นต่อไป: ปิดสิทธิ์วันนี้ (ใน J2Claim)</div>
            <p className="mt-1">หลังนำเข้า JHCIS แล้ว ให้เปิด Authen → ดึง Claim Code → <b>ปิดสิทธิ์ในวันเดียวกัน</b> ครบทุกรายของวันนี้ ทั้ง NCD / Hep / สาวไทยแก้มแดง (ปิดย้อนหลังข้ามวันไม่ได้)</p>
            <Link to="/daily-close" onClick={onClose} className="btn btn-primary mt-2 !py-1.5 text-xs">🛡️ ไปหน้า “ตรวจสอบบริการและปิดสิทธิ์รายวัน”</Link>
          </div>
        )}
        {msg && <div className="flex items-start gap-2 text-emerald-700" role="status"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /><span>{msg}</span></div>}
        {errs.length > 0 && <div className="rounded-xl bg-red-50 p-3 text-xs text-red-800 ring-1 ring-red-200">ผิดพลาดล่าสุด: {errs.slice(0, 3).map((r) => `${r.name}: ${r.jhcisError || '-'}`).join(' · ')} (กดนำเข้าอีกครั้งเพื่อลองใหม่)</div>}
        <Opt icon={ClipboardList} tone="bg-gradient-to-br from-violet-500 to-purple-600" title="ดาวน์โหลดใบรหัสคีย์ JHCIS (สำรอง)" desc={`รายการพร้อมส่ง ${ready.length} รายการ`} busy={false} onClick={() => exportWorkbook('jhcis', ready, [], null, '')} />
        <div className="flex items-start gap-2 text-xs text-slate-500"><DatabaseZap className="mt-0.5 h-4 w-4 shrink-0" /> ตัวนำเข้าบนเครื่อง JHCIS เขียนเป็น visit ใหม่ ตรวจซ้ำก่อนทุกราย ไม่แก้/ลบข้อมูลเดิม และมีไฟล์ย้อนกลับ ผู้ให้บริการ = ผู้คัดกรองที่เลือก</div>
      </div>
    </Modal>
  );
}
