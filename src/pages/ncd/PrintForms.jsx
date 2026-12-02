// เลือกแบบคัดกรองกระดาษสำหรับ อสม. แล้วเปิดหน้าต่างพิมพ์ (A4 หน้าเดียวต่อแบบ)
import { useState } from 'react';
import { Printer } from 'lucide-react';
import { Modal } from '../../components/ui';
import { FORM_LIST, buildFormsHtml } from '../../lib/screenForms';

export default function PrintForms({ onClose, only }) {
  const list = only ? FORM_LIST.filter((f) => only.includes(f.key)) : FORM_LIST;
  const [sel, setSel] = useState(() => list.map((f) => f.key));
  const [err, setErr] = useState('');
  const toggle = (k) => setSel((s) => (s.includes(k) ? s.filter((x) => x !== k) : [...s, k]));
  const go = () => {
    if (!sel.length) { setErr('เลือกอย่างน้อย 1 แบบ'); return; }
    const w = window.open('', '_blank');
    if (!w) { setErr('เบราว์เซอร์บล็อกหน้าต่างใหม่ — อนุญาตป๊อปอัปสำหรับเว็บนี้แล้วกดอีกครั้ง'); return; }
    w.document.open(); w.document.write(buildFormsHtml(sel)); w.document.close();
    setTimeout(() => { try { w.focus(); w.print(); } catch { /* ผู้ใช้กดพิมพ์เองได้จากแถบด้านบน */ } }, 700);
  };
  return (
    <Modal title="พิมพ์แบบคัดกรองสำหรับ อสม." onClose={onClose} footer={<><button className="btn btn-outline" onClick={onClose}>ปิด</button><button className="btn btn-primary" onClick={go}><Printer className="h-4 w-4" /> พิมพ์ {sel.length} แบบ</button></>}>
      <div className="space-y-2">
        <p className="text-sm text-slate-600">เลือกแบบที่ต้องการ (1 แบบ = 1 หน้า A4) ช่องกรอกตรงกับแบบฟอร์มในแอป ให้ อสม. กรอกแล้วคีย์เข้าแอปตามลำดับ</p>
        {list.map((f) => (
          <label key={f.key} className="flex min-h-11 items-center gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium">
            <input type="checkbox" className="h-5 w-5" checked={sel.includes(f.key)} onChange={() => toggle(f.key)} />{f.title}
          </label>
        ))}
        {err && <div className="rounded-lg bg-red-50 p-2 text-sm text-red-700">{err}</div>}
        <p className="text-xs text-slate-500">เคล็ดลับ: ตอนพิมพ์ ปิดตัวเลือก “ส่วนหัวและท้ายกระดาษ” และเลือกขนาดกระดาษ A4 / สเกล 100%</p>
      </div>
    </Modal>
  );
}
