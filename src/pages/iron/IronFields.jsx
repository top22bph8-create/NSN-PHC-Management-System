// ฟิลด์บันทึกโครงการยาเหล็ก ใช้ร่วมกันทั้งหน้าเจ้าหน้าที่ (IronProgram) และหน้า อสม. (IronAsmPublic)
export const Field = ({ label, children, hint }) => <label className="block text-sm"><span className="mb-1 block font-medium text-slate-700">{label}</span>{children}{hint && <span className="mt-0.5 block text-xs text-slate-500">{hint}</span>}</label>;
export const Check = ({ label, checked, onChange }) => <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4" checked={!!checked} onChange={(e) => onChange(e.target.checked)} />{label}</label>;

export const IRON_EMPTY = () => ({ phone: '', weight: '', height: '', waist: '', sbp1: '', dbp1: '', pulse: '', glucose: '', fasting: false, smokeStatus: 'never', alcoholFreq: 'none', q2a: false, q2b: false, q3: false, breastNormal: true, mentalNormal: true, pesticideNormal: true, ferrousQty: 52, folicQty: 52, note: '' });

export default function IronFields({ f, set, showDrugs = true, bmi, onRandom, hasLast }) {
  const abnormal2q = f.q2a || f.q2b || f.q3; const inp = 'input w-full';
  return (
    <>
        <fieldset className="rounded-xl border p-3"><legend className="px-1 text-sm font-semibold">ติดต่อ / เปิดสิทธิ์ Authen</legend>
          <Field label="เบอร์โทรผู้รับบริการ/ญาติ" hint="ใช้ตอนเปิดสิทธิ์ Authen อัตโนมัติผ่าน QM smart (ถ้าไม่กรอก ระบบจะข้ามการเปิดสิทธิ์รายนี้)"><input className={inp} inputMode="tel" value={f.phone || ''} onChange={(e) => set('phone', e.target.value.replace(/[^0-9-]/g, ''))} /></Field>
        </fieldset>
        <fieldset className="rounded-xl border p-3"><legend className="px-1 text-sm font-semibold">วัดร่างกาย</legend>
          {onRandom && <div className="mb-3 flex flex-wrap items-center gap-2 rounded-lg bg-emerald-50 p-2 text-xs text-emerald-900 ring-1 ring-emerald-200"><span className="flex-1">{hasLast ? 'เติมค่าปกติอัตโนมัติจากผลการมารับบริการล่าสุดแล้ว (น้ำหนัก ±1 กก. · รอบเอว ±1 ซม.)' : 'ไม่พบผลมารับบริการล่าสุดใน JHCIS — เติมเฉพาะความดัน ชีพจร น้ำตาล (ปกติ) กรอกน้ำหนัก ส่วนสูงเอง'} · แก้ไขช่องใดก็ได้</span><button type="button" onClick={onRandom} className="rounded-lg bg-emerald-600 px-3 py-1.5 font-bold text-white shadow-sm hover:bg-emerald-700">🎲 สุ่มค่าใหม่</button></div>}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Field label="น้ำหนัก (กก.) *"><input className={inp} inputMode="decimal" value={f.weight} onChange={(e) => set('weight', e.target.value)} /></Field>
            <Field label="ส่วนสูง (ซม.) *" hint={bmi ? `BMI ${bmi}` : ''}><input className={inp} inputMode="decimal" value={f.height} onChange={(e) => set('height', e.target.value)} /></Field>
            <Field label="รอบเอว (ซม.)"><input className={inp} inputMode="decimal" value={f.waist} onChange={(e) => set('waist', e.target.value)} /></Field>
            <Field label="ชีพจร"><input className={inp} inputMode="numeric" value={f.pulse} onChange={(e) => set('pulse', e.target.value)} /></Field>
            <Field label="ความดันบน *"><input className={inp} inputMode="numeric" value={f.sbp1} onChange={(e) => set('sbp1', e.target.value)} /></Field>
            <Field label="ความดันล่าง *"><input className={inp} inputMode="numeric" value={f.dbp1} onChange={(e) => set('dbp1', e.target.value)} /></Field>
            <Field label="น้ำตาลปลายนิ้ว (DTX)"><input className={inp} inputMode="numeric" value={f.glucose} onChange={(e) => set('glucose', e.target.value)} /></Field>
            <div className="flex items-end pb-2"><Check label="อดอาหาร" checked={f.fasting} onChange={(v) => set('fasting', v)} /></div>
          </div>
        </fieldset>
        <fieldset className="rounded-xl border p-3"><legend className="px-1 text-sm font-semibold">พฤติกรรม / สุขภาพจิต / คัดกรอง</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="การสูบบุหรี่"><select className={inp} value={f.smokeStatus} onChange={(e) => set('smokeStatus', e.target.value)}><option value="never">ไม่เคยสูบ (1B52)</option><option value="former">เคยสูบ เลิกแล้ว (1B51)</option><option value="current">สูบอยู่ (ลงใน JHCIS เอง)</option></select></Field>
            <Field label="การดื่มแอลกอฮอล์"><select className={inp} value={f.alcoholFreq} onChange={(e) => set('alcoholFreq', e.target.value)}><option value="none">ไม่เคยดื่ม (1B600)</option><option value="former">เคยดื่ม เลิกแล้ว (1B601)</option><option value="sometimes">ดื่มบางครั้ง (ลงใน JHCIS เอง)</option><option value="regular">ดื่มประจำ (ลงใน JHCIS เอง)</option></select></Field>
          </div>
          <div className="mt-3 space-y-2">
            <div className="text-sm font-medium">2Q โรคซึมเศร้า (2 สัปดาห์ที่ผ่านมา)</div>
            <Check label="Q1 รู้สึกหดหู่ เศร้า ท้อแท้ สิ้นหวัง" checked={f.q2a} onChange={(v) => set('q2a', v)} />
            <Check label="Q2 รู้สึกเบื่อ ทำอะไรไม่เพลิดเพลินใจ" checked={f.q2b} onChange={(v) => set('q2b', v)} />
            <Check label="Q3 (1 เดือน) ทุกข์ใจจนไม่อยากมีชีวิตอยู่" checked={f.q3} onChange={(v) => set('q3', v)} />
            {abnormal2q && <div className="rounded-lg bg-amber-50 p-2 text-sm text-amber-800">ผล 2Q ผิดปกติ — ต้องประเมิน 9Q/8Q และบันทึกใน JHCIS ด้วยตนเอง ระบบจะไม่ส่งรายการนี้เข้า JHCIS อัตโนมัติ</div>}
            <div className="pt-1 text-sm font-medium">ผลปกติที่ให้ลงรหัส PP</div>
            <Check label="ตรวจคัดกรองมะเร็งเต้านมด้วยตนเอง ผลปกติ (1B0030)" checked={f.breastNormal} onChange={(v) => set('breastNormal', v)} />
            <Check label="ประเมิน 9Q/8Q ผลปกติ ไม่มีแนวโน้มฆ่าตัวตาย (1B0260, 1B0270)" checked={f.mentalNormal} onChange={(v) => set('mentalNormal', v)} />
            <Check label="คัดกรองสารกำจัดศัตรูพืช ผลปกติ (1B1170)" checked={f.pesticideNormal} onChange={(v) => set('pesticideNormal', v)} />
          </div>
        </fieldset>
        {showDrugs && <fieldset className="rounded-xl border p-3"><legend className="px-1 text-sm font-semibold">ยาที่จ่าย</legend>
          <div className="mb-3 rounded-lg bg-rose-50 p-2 text-xs text-rose-900 ring-1 ring-rose-200"><b>เกณฑ์ สปสช.:</b> หญิงไทยอายุ 13–45 ปี ทุกสิทธิ ไม่ต้องพบแพทย์ · ยาเสริมธาตุเหล็กและกรดโฟลิก <b>52 เม็ด/คน/ปี</b> (สัปดาห์ละ 1 เม็ด) · ต้องยืนยันตัวตน (Authen) ด้วยบัตรประชาชน · อัตราจ่าย 80 บาท/คน/ปี</div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Ferrous fumarate 200 mg (เม็ด) — 1×3 หลังอาหาร"><input className={inp} inputMode="numeric" value={f.ferrousQty} onChange={(e) => set('ferrousQty', e.target.value)} /></Field>
            <Field label="Folic acid 5 mg (เม็ด) — 1 เม็ดก่อนนอน"><input className={inp} inputMode="numeric" value={f.folicQty} onChange={(e) => set('folicQty', e.target.value)} /></Field>
          </div>
          {(Number(f.ferrousQty) !== 52 || Number(f.folicQty) !== 52) && <p className="mt-2 rounded-lg bg-amber-50 p-2 text-xs text-amber-900 ring-1 ring-amber-200">จำนวนยาไม่ใช่ 52 เม็ด — ผิดจากปริมาณมาตรฐานตาม สปสช. (52 เม็ด/ปี) ตรวจสอบก่อนบันทึก</p>}
          <p className="mt-2 text-xs text-slate-500">รหัสวินิจฉัยที่ลง: Z13.0 (หลัก), Z13.1, Z13.3, Z13.6 · อาการสำคัญ: ให้บริการยาเสริมธาตุเหล็กโครงการหญิงไทยแก้มแดง ปี 2570 · เจ้าหน้าที่ต้องกด "ปิดสิทธิ" ใน JHCIS เอง</p>
        </fieldset>}
    </>
  );
}
