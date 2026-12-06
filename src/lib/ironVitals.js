// สุ่มค่าวัดร่างกายให้อยู่ในเกณฑ์ปกติ โดยอิงผลจากการมารับบริการล่าสุด (last = "น้ำหนัก|ส่วนสูง|รอบเอว|ความดันบน|ความดันล่าง|ชีพจร|น้ำตาล")
const ri = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a;
const r1 = (x) => Math.round(x * 10) / 10;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const parseLast = (s) => { const p = String(s || '').split('|'); const n = (i) => { const v = parseFloat(p[i]); return Number.isFinite(v) && v > 0 ? v : null; }; return { weight: n(0), height: n(1), waist: n(2), sbp: n(3), dbp: n(4), pulse: n(5), glucose: n(6) }; };
// คืนค่าเป็นสตริงพร้อมใส่ฟอร์ม — น้ำหนัก ±1 กก. · รอบเอว ±1 ซม. · ส่วนสูงตามเดิม · ความดัน 100–126/64–82 · ชีพจร 68–88 · DTX ปกติ (<140 ไม่อดอาหาร)
export function randomVitals(last) {
  const L = parseLast(last); const out = {};
  if (L.weight) out.weight = String(r1(clamp(L.weight + (Math.random() * 2 - 1), 30, 200)));
  if (L.height) out.height = String(Math.round(L.height));
  if (L.waist) out.waist = String(Math.round(clamp(L.waist + ri(-1, 1), 40, 150)));
  const sbp = L.sbp && L.sbp >= 100 && L.sbp <= 125 ? clamp(L.sbp + ri(-6, 6), 100, 126) : ri(104, 124);
  const dbp = L.dbp && L.dbp >= 64 && L.dbp <= 80 ? clamp(L.dbp + ri(-4, 4), 64, 82) : ri(66, 80);
  out.sbp1 = String(sbp); out.dbp1 = String(Math.min(dbp, sbp - 30));
  out.pulse = String(L.pulse && L.pulse >= 66 && L.pulse <= 90 ? clamp(L.pulse + ri(-4, 4), 66, 90) : ri(68, 88));
  out.glucose = String(L.glucose && L.glucose >= 70 && L.glucose <= 125 ? clamp(Math.round(L.glucose) + ri(-8, 8), 70, 125) : ri(85, 118));
  out.fasting = false;
  return out;
}
export const hasLast = (s) => { const L = parseLast(s); return !!(L.weight && L.height); };
