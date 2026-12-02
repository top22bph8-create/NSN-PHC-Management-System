// พิมพ์แบบคัดกรองกระดาษสำหรับ อสม. (A4 หน้าเดียวต่อแบบ) — 2 โหมด: แบบเปล่า / แบบที่ดึงข้อมูลจากผลคัดกรองเข้าแบบฟอร์ม
// แต่ละแบบระบุกลุ่ม (ชาย/หญิง + ช่วงอายุ) ที่หัวกระดาษ · แบบสาวไทยแก้มแดงแยกอยู่ในหน้าโครงการ
import { useMemo, useState } from 'react';
import { Printer } from 'lucide-react';
import { Modal } from '../../components/ui';
import { FORM_LIST, buildFormsHtml, formKeyFor } from '../../lib/screenForms';

const MAX_FILLED = 300;
export function openPrint(items) {
  const w = window.open('', '_blank');
  if (!w) return false;
  w.document.open(); w.document.write(buildFormsHtml(items)); w.document.close();
  setTimeout(() => { try { w.focus(); w.print(); } catch { /* ผู้ใช้กดพิมพ์เองได้จากแถบด้านบน */ } }, 700);
  return true;
}
// ปุ่มพิมพ์แบบที่กรอกข้อมูลแล้วของรายการเดียว (ใช้ในรายการผลคัดกรอง) — คืน false ถ้าไม่มีแบบสำหรับกลุ่มนี้
export function printOne(r) {
  const key = formKeyFor(r);
  if (!key) { window.alert?.('ไม่มีแบบฟอร์มสำหรับกลุ่มนี้ (ระบบมีแบบอายุ 15–59 ปี)'); return false; }
  return openPrint([{ key, data: r }]);
}

export default function PrintForms({ onClose, only, records }) {
  const list = only ? FORM_LIST.filter((f) => only.includes(f.key)) : FORM_LIST;
  const [mode, setMode] = useState('blank');
  const [sel, setSel] = useState(() => list.map((f) => f.key));
  const [err, setErr] = useState('');
  const toggle = (k) => setSel((s) => (s.includes(k) ? s.filter((x) => x !== k) : [...s, k]));
  const groups = useMemo(() => { const m = {}; let skip = 0; (records || []).forEach((r) => { const k = formKeyFor(r); if (!k || !list.some((f) => f.key === k)) { skip += 1; return; } (m[k] ||= []).push(r); }); return { m, skip }; }, [records]); // eslint-disable-line react-hooks/exhaustive-deps
  const filledItems = list.filter((f) => sel.includes(f.key)).flatMap((f) => (groups.m[f.key] || []).map((r) => ({ key: f.key, data: r })));
  const go = () => {
    setErr('');
    const items = mode === 'blank' ? sel.map((k) => ({ key: k })) : filledItems;
    if (!items.length) { setErr(mode === 'blank' ? 'เลือกอย่างน้อย 1 แบบ' : 'ไม่มีรายการที่จะพิมพ์'); return; }
    if (items.length > MAX_FILLED) { setErr(`พิมพ์ครั้งละไม่เกิน ${MAX_FILLED} แผ่น — กรองรายการให้น้อยลง (เช่น เลือกหมู่บ้าน)`); return; }
    if (!openPrint(items)) setErr('เบราว์เซอร์บล็อกหน้าต่างใหม่ — อนุญาตป๊อปอัปสำหรับเว็บนี้แล้วกดอีกครั้ง');
  };
  const count = mode === 'blank' ? sel.length : filledItems.length;
  const tabs = [['blank', 'แบบเปล่า']].concat(records ? [['filled', `แบบที่ดึงข้อมูลจากการคัดกรอง (${(records || []).length})`]] : []);
  return (
    <Modal title="พิมพ์แบบคัดกรองสำหรับ อสม." onClose={onClose} footer={<><button className="btn btn-outline" onClick={onClose}>ปิด</button><button className="btn btn-primary" onClick={go}><Printer className="h-4 w-4" /> พิมพ์ {count} {mode === 'blank' ? 'แบบ' : 'แผ่น'}</button></>}>
      <div className="space-y-3">
        {tabs.length > 1 && <div role="tablist" className="flex flex-wrap gap-2">{tabs.map(([k, t]) => <button key={k} role="tab" aria-selected={mode === k} onClick={() => { setMode(k); setErr(''); }} className={`rounded-full px-3 py-1.5 text-sm font-semibold ${mode === k ? 'bg-slate-800 text-white' : 'bg-slate-100 text-slate-700'}`}>{t}</button>)}</div>}
        <p className="text-sm text-slate-600">{mode === 'blank' ? 'พิมพ์แบบเปล่าให้ อสม. กรอก (1 แบบ = 1 หน้า A4) ช่องกรอกตรงกับแบบฟอร์มในแอป' : 'พิมพ์แบบที่ใส่ข้อมูลจากผลคัดกรองที่บันทึกแล้วลงในแบบ 1 คน = 1 แผ่น โดยเลือกแบบตามเพศและช่วงอายุของแต่ละคน (ใช้รายการที่กรองอยู่ในหน้านี้)'}</p>
        {list.map((f) => (
          <label key={f.key} className="flex min-h-11 items-center gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium">
            <input type="checkbox" className="h-5 w-5" checked={sel.includes(f.key)} onChange={() => toggle(f.key)} />
            <span className="flex-1">{f.title}</span>
            {mode === 'filled' && <span className="text-xs text-slate-500">{(groups.m[f.key] || []).length} คน</span>}
          </label>
        ))}
        {mode === 'filled' && groups.skip > 0 && <div className="rounded-lg bg-amber-50 p-2 text-xs text-amber-800">ข้าม {groups.skip} ราย: อายุนอกช่วง 15–59 ปี หรือไม่มีแบบของกลุ่มนี้</div>}
        {err && <div className="rounded-lg bg-red-50 p-2 text-sm text-red-700">{err}</div>}
        <p className="text-xs text-slate-500">เคล็ดลับ: ตอนพิมพ์ ปิดตัวเลือก “ส่วนหัวและท้ายกระดาษ” และเลือกกระดาษ A4 / สเกล 100%</p>
      </div>
    </Modal>
  );
}
