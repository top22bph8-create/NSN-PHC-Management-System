// ค้นหาชื่อแบบพิมพ์สั้นได้ + แสดงชื่อที่ใกล้เคียง: พิมพ์ชื่อหรือนามสกุล "2 ตัวอักษรแรก" ก็พบ
// คะแนน 3 = ขึ้นต้นตรง · 2 = มีคำนี้อยู่ในชื่อ · 1 = ใกล้เคียง (สะกดต่างไป 1 ตัว หรือขึ้นต้นด้วยตัวเดียวกัน) · 0 = ไม่เกี่ยว
const PFX = /^(ว่าที่ร้อยตรี|ว่าที่|เด็กชาย|เด็กหญิง|นางสาว|น\.ส\.|ด\.ช\.|ด\.ญ\.|นาย|นาง|พระ|ดร\.)\s*/;
const clean = (t) => String(t || '').normalize('NFC').replace(/[​\s]+/g, ' ').trim().toLowerCase();
export const nameTokens = (name) => { const n = clean(name).replace(PFX, ''); return n ? n.split(' ').filter(Boolean) : []; };
function lev(a, b) {
  if (a === b) return 0; if (!a.length) return b.length; if (!b.length) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const cur = [i]; for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = cur; }
  return prev[b.length];
}
function tokenScore(tok, q) {
  if (tok.startsWith(q)) return 3;
  if (tok.includes(q)) return 2;
  if (q.length >= 3 && lev(tok.slice(0, q.length), q) <= 1) return 1;
  if (q.length >= 3 && lev(tok.slice(0, q.length + 1), q) <= 1) return 1;
  if (q.length === 2 && tok[0] === q[0]) return 1;
  return 0;
}
// คะแนนของชื่อหนึ่งชื่อกับคำค้น (ทุกคำที่พิมพ์ต้องตรงกับคำใดคำหนึ่งในชื่อ)
export function scoreName(name, query) {
  const qs = clean(query).replace(PFX, '').split(' ').filter(Boolean); if (!qs.length) return 0;
  const toks = nameTokens(name); if (!toks.length) return 0;
  let total = 0;
  for (const q of qs) { let best = 0; for (const t of toks) best = Math.max(best, tokenScore(t, q)); if (!best) return 0; total += best; }
  return total / qs.length;
}
// list: รายการคน · nameOf: ฟังก์ชันดึงชื่อ · ผลลัพธ์เรียงจากตรงที่สุดก่อน แต่ละรายการมี _score (3 ตรง/2 มีอยู่/1 ใกล้เคียง)
export function searchPeople(list, query, nameOf = (p) => p.name, max = 40) {
  if (!clean(query)) return list;
  return list.map((p) => ({ p, s: scoreName(nameOf(p), query) })).filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s || String(nameOf(a.p)).localeCompare(String(nameOf(b.p)), 'th')).slice(0, max).map((x) => ({ ...x.p, _score: x.s }));
}
export const isDigitQuery = (q) => /^\d[\d-\s]*$/.test(String(q || '').trim()) && String(q).replace(/\D/g, '').length >= 4;
