// ตัวกรองตามพยัญชนะต้นของชื่อ (ก ข ค …) ให้ อสม. กดหาชื่อกลุ่มเป้าหมายได้เร็ว ไม่ต้องพิมพ์
const PREFIX = /^(นางสาว|น\.ส\.|นาง|นาย|เด็กชาย|เด็กหญิง|ด\.ช\.|ด\.ญ\.|สาว|พระ|พญ\.|นพ\.)/;
export const firstLetter = (name) => { const t = String(name || '').trim().replace(PREFIX, '').trim(); const m = t.match(/[ก-ฮ]/); return m ? m[0] : ''; };

export default function LetterChips({ names = [], value, onChange }) {
  const set = [...new Set(names.map(firstLetter).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'th'));
  if (set.length < 2) return null;
  return (
    <div role="group" aria-label="กรองตามพยัญชนะต้นของชื่อ">
      <div className="mb-1 text-xs text-slate-500">กดพยัญชนะต้นของชื่อ</div>
      <div className="flex flex-wrap gap-1.5">
        <button type="button" aria-pressed={!value} onClick={() => onChange('')} className={`h-10 min-w-10 rounded-lg border px-2 text-sm font-semibold ${!value ? 'border-rose-600 bg-rose-50 text-rose-800' : 'border-slate-200 bg-white text-slate-600'}`}>ทั้งหมด</button>
        {set.map((c) => <button type="button" key={c} aria-pressed={value === c} onClick={() => onChange(value === c ? '' : c)} className={`h-10 min-w-10 rounded-lg border px-2 text-base font-semibold ${value === c ? 'border-rose-600 bg-rose-50 text-rose-800' : 'border-slate-200 bg-white text-slate-700'}`}>{c}</button>)}
      </div>
    </div>
  );
}
