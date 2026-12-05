// หัวแบบฟอร์มพิมพ์: โลโก้ (ขาวดำ) + ชื่อหน่วยบริการ + หน่วยงานต้นสังกัด + ปีงบประมาณ — ใช้ร่วมกันทั้งแบบคัดกรอง NCD และสาวไทยแก้มแดง
export const ORG = { fy: '2570', unit: 'โรงพยาบาลส่งเสริมสุขภาพตำบลบ้านหนองสนม', dept: 'กองสาธารณสุข องค์การบริหารส่วนจังหวัดสกลนคร' };
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const logoUrl = () => { try { return new URL('logo.png', document.baseURI).href; } catch { return ''; } };
// ปีงบประมาณ (พ.ศ.) จากวันที่ YYYY-MM-DD — เริ่ม 1 ต.ค.
export const fyBEOf = (iso) => { const s = String(iso || ''); if (!/^\d{4}-\d{2}/.test(s)) return ''; const y = Number(s.slice(0, 4)); return String((Number(s.slice(5, 7)) >= 10 ? y + 1 : y) + 543); };
export const orgBand = (fy = ORG.fy) => {
  const lg = logoUrl();
  return `<div class="orgb">${lg ? `<img src="${esc(lg)}" alt="">` : ''}<div><div class="o1">${esc(ORG.unit)}</div><div class="o2">${esc(ORG.dept)} · ปีงบประมาณ ${esc(fy || ORG.fy)}</div></div></div>`;
};
export const ORG_CSS = '.orgb{display:flex;align-items:center;gap:7px;margin-bottom:2px}.orgb img{height:36px;width:36px;object-fit:contain;filter:grayscale(1) contrast(1.2)}.o1{font-size:12pt;font-weight:bold;line-height:1.2}.o2{font-size:9pt;color:#222;line-height:1.25}@media print{.orgb img{-webkit-print-color-adjust:exact;print-color-adjust:exact}}';
