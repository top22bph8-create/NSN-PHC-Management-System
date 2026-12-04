// เลือกชื่อ อสม. ผู้คัดกรองจากรายชื่อของหมู่บ้านนั้น (ทะเบียน อสม.) — กดชื่อตัวเองได้เลย ไม่ต้องพิมพ์; ถ้าไม่มีชื่อในรายการยังพิมพ์เองได้
import { useState } from 'react';
import { Check, UserRound } from 'lucide-react';

export default function VhvPicker({ names = [], value, onChange, label = 'ชื่อ-สกุล อสม. ผู้คัดกรอง', id = 'asm-name' }) {
  const [typing, setTyping] = useState(false);
  const has = names.length > 0;
  const inList = has && names.includes(value);
  const manual = typing || !has || (!!value && !inList);
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-medium">{label}</label>
      {has && (
        <>
          <p className="mb-2 text-xs text-slate-500">กดชื่อของตัวเอง ({names.length} คนในหมู่บ้านนี้)</p>
          <div className="grid max-h-64 grid-cols-1 gap-2 overflow-y-auto sm:grid-cols-2" role="radiogroup" aria-label="รายชื่อ อสม. ของหมู่บ้าน">
            {names.map((n) => (
              <button type="button" key={n} role="radio" aria-checked={value === n} onClick={() => { setTyping(false); onChange(n); }}
                className={`flex min-h-12 items-center gap-2 rounded-xl border-2 px-3 text-left text-sm font-semibold transition ${value === n ? 'border-emerald-600 bg-emerald-50 text-emerald-800' : 'border-slate-200 bg-white text-slate-700 active:bg-emerald-50'}`}>
                {value === n ? <Check className="h-4 w-4 shrink-0" /> : <UserRound className="h-4 w-4 shrink-0 opacity-50" />}<span className="min-w-0 flex-1 truncate">{n}</span>
              </button>
            ))}
          </div>
          {!manual && <button type="button" className="mt-2 text-xs text-slate-500 underline" onClick={() => { setTyping(true); onChange(''); }}>ไม่พบชื่อของฉัน — พิมพ์ชื่อเอง</button>}
        </>
      )}
      {manual && (
        <input id={id} className={`input !h-12 ${has ? 'mt-2' : ''} ${(value || '').trim().length < 2 ? '!border-amber-500 !ring-2 !ring-amber-300' : ''}`} value={value} onChange={(e) => onChange(e.target.value)} placeholder="เช่น นางสมศรี ใจดี" autoComplete="name" />
      )}
    </div>
  );
}
