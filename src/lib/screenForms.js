// แบบคัดกรองกระดาษสำหรับ อสม. (A4 หน้าเดียวต่อแบบ) — ฟิลด์ตรงกับแบบฟอร์มในแอป (ScreenWizard / IronFields)
// buildFormsHtml(keys) สร้างเอกสาร HTML เต็มหน้า เปิดในหน้าต่างใหม่แล้วสั่งพิมพ์
import { ORG_CSS, fyBEOf, orgBand } from './formHeader';
let CUR = null; // ข้อมูลของแบบที่กำลังสร้าง (ใช้คำนวณปีงบประมาณบนหัวแบบ)
export const FORM_LIST = [
  { key: 'ncd-M-15', title: 'NCD ชาย 15–34 ปี', sex: 'M', grp: '15-34' },
  { key: 'ncd-F-15', title: 'NCD หญิง 15–34 ปี', sex: 'F', grp: '15-34' },
  { key: 'ncd-M-35', title: 'NCD ชาย 35–59 ปี', sex: 'M', grp: '35-59' },
  { key: 'ncd-F-35', title: 'NCD หญิง 35–59 ปี', sex: 'F', grp: '35-59' },
  { key: 'iron', title: 'โครงการสาวไทยแก้มแดง หญิง 13–45 ปี', iron: true },
];

const esc = (v) => String(v ?? '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
// ถ้าติ๊ก on=true จะขึ้นเครื่องหมาย ✓ ในช่อง (ใช้กับแบบที่ดึงข้อมูลจากการคัดกรอง)
const cb = (t, on = false) => `<span class="ck"><span class="bx${on ? ' on' : ''}">${on ? '✓' : ''}</span>${t}</span>`;
const opts = (...a) => a.map((x) => (Array.isArray(x) ? cb(x[0], !!x[1]) : cb(x))).join(' ');
const line = (label, w = '', val = '') => `<span class="fl" style="${w}"><b>${label}</b><i>${esc(val)}</i></span>`;
const boxes = (n, v = '') => { const ds = String(v || '').replace(/\D/g, ''); return `<span class="cid">${Array.from({ length: n }, (_, i) => `<u>${esc(ds[i] || '')}</u>`).join('')}</span>`; };
const thDate = (iso) => { if (!iso) return ''; const m = String(iso).match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? `${Number(m[3])}/${Number(m[2])}/${Number(m[1]) + 543}` : String(iso); };
const head = (title, sub, tag) => `<div class="hd"><div>${orgBand(fyBEOf(CUR?.screenDate) || undefined)}<div class="t2">${title}</div><div class="t3">${sub}</div></div><div class="tag">${tag}</div></div>`;
const A = (a, v) => Array.isArray(a) && a.includes(v);

const person = (sex, d) => { const x = d || {}; return `<div class="sec"><div class="st">1. ข้อมูลบุคคล</div>
<div class="row">${line('ชื่อ-สกุล', 'flex:2', x.name)}${line('วันที่คัดกรอง', 'flex:1', thDate(x.screenDate))}</div>
<div class="row"><span class="fl"><b>เลขบัตรประชาชน</b>${boxes(13, x.cid)}</span></div>
<div class="row">${line('วัน/เดือน/ปีเกิด', 'flex:1.2', thDate(x.birthDate))}${line('อายุ (ปี)', 'flex:.6', x.age)}<span class="fl"><b>เพศ</b> ${cb(sex === 'M' ? 'ชาย' : 'หญิง', !!d)}</span>${line('เบอร์โทร', 'flex:1', x.phone)}</div>
<div class="row">${line('หมู่ที่', 'flex:.5', x.villageNo)}${line('บ้านเลขที่', 'flex:.7', x.houseNo)}<span class="fl"><b>สถานที่คัดกรอง</b> ${cb('ในชุมชน/หมู่บ้าน', x.screenPlace === 'community')} ${cb('ที่ รพ.สต.', x.screenPlace === 'unit')}</span></div></div>`; };

const history = (d) => { const x = d || {}; return `<div class="sec"><div class="st">ประวัติสุขภาพ (ติ๊กข้อที่ใช่)</div>
<div class="g2">${cb('เคยได้รับการวินิจฉัยเป็นเบาหวานแล้ว', x.knownDM)}${cb('เคยได้รับการวินิจฉัยเป็นความดันโลหิตสูงแล้ว', x.knownHT)}${cb('พ่อ/แม่/พี่น้อง เป็นเบาหวาน', x.familyDM)}${cb('พ่อ/แม่/พี่น้อง เป็นความดันโลหิตสูง', x.familyHT)}${cb('เคยวัดความดันได้สูงมาก่อน (ยังไม่ได้วินิจฉัย)', x.hxHT)}</div></div>`; };

const behavior = (d) => { const x = d || {}; return `<div class="sec"><div class="st">2. พฤติกรรม (เลือกข้อเดียวต่อหัวข้อ)</div>
<div class="r2"><b>การสูบบุหรี่</b> ${opts(['ไม่เคยสูบ', x.smokeStatus === 'never'], ['เลิกแล้ว', x.smokeStatus === 'former'], [`สูบอยู่ วันละ ${x.smokeStatus === 'current' && x.smokePerDay ? esc(x.smokePerDay) : '____'} มวน`, x.smokeStatus === 'current'])}</div>
<div class="r2"><b>การดื่มสุรา</b> ${opts(['ไม่เคยดื่ม', x.alcoholFreq === 'none'], ['เลิกดื่มแล้ว ≥ 1 ปี', x.alcoholFreq === 'former'], ['ดื่มบางครั้ง', x.alcoholFreq === 'sometimes'], ['ดื่มเป็นประจำ', x.alcoholFreq === 'regular'])}</div>
<div class="r2"><b>ออกกำลังกาย ≥ 150 นาที/สัปดาห์</b> ${opts(['เพียงพอ', x.exercise === 'enough'], ['ไม่เพียงพอ', x.exercise === 'low'])}&emsp;<b>กินหวาน</b> ${opts(['น้อย', x.sweet === 'rare'], ['บ่อย', x.sweet === 'often'])}</div>
<div class="r2"><b>กินเค็ม (ปลาร้า น้ำปลา ของหมักดอง)</b> ${opts(['ไม่จัด', x.salty === 'ok'], ['เค็มจัด', x.salty === 'often'])}&emsp;<b>กินผักผลไม้</b> ${opts(['เพียงพอ', x.veg === 'ok'], ['น้อย', x.veg === 'low'])}</div>
<div class="r2"><b>อาการที่พบ</b> ${opts(['ปัสสาวะบ่อย/กลางคืน', A(x.symptoms, 'polyuria')], ['กระหายน้ำมาก', A(x.symptoms, 'polydipsia')], ['น้ำหนักลดโดยไม่ทราบสาเหตุ', A(x.symptoms, 'weightloss')], ['ปวดศีรษะ/เวียนศีรษะบ่อย', A(x.symptoms, 'headache')], ['ตามัว', A(x.symptoms, 'blurred')], ['ชาปลายมือปลายเท้า', A(x.symptoms, 'numb')])}</div></div>`; };

const yn = (v) => (v === true || v === false ? [['ไม่มี', v === false], ['มี', v === true]] : [['ไม่มี', false], ['มี', false]]);
const mental = (d) => { const x = d || {}; return `<div class="sec"><div class="st">3. สุขภาพจิต — ซึมเศร้า 2Q (2 สัปดาห์ที่ผ่านมา)</div>
<div class="r2"><b>Q1 รู้สึกหดหู่ เศร้า ท้อแท้สิ้นหวัง</b> ${opts(...yn(x.q2a))}&emsp;<b>Q2 รู้สึกเบื่อ ทำอะไรก็ไม่เพลิดเพลิน</b> ${opts(...yn(x.q2b))}</div>
<div class="r2"><b>คะแนนความเครียด ST-5 (0–15)</b> ${line('คะแนน', 'width:70px', x.st5)}&emsp;<b>สารเสพติด</b> ${opts(['ไม่ใช้', x.drug === 'no'], ['ใช้/เคยใช้ใน 3 เดือน', x.drug === 'yes'])}</div></div>`; };

const bodyMeas = (sex, d) => { const x = d || {}; return `<div class="sec"><div class="st">4. วัดร่างกาย</div>
<div class="row">${line('น้ำหนัก (กก.)', '', x.weight)}${line('ส่วนสูง (ซม.)', '', x.height)}${line('รอบเอว (ซม.)', '', x.waist)}<span class="fl small">เกณฑ์รอบเอวเกิน ≥ ${sex === 'M' ? '90' : '80'} ซม.</span></div>
<div class="row"><b>ความดันโลหิต ครั้งที่ 1</b>${line('ตัวบน', '', x.sbp1)}/${line('ตัวล่าง', '', x.dbp1)}<b style="margin-left:10px">ครั้งที่ 2 (วัดซ้ำหลังพัก 5 นาที เมื่อค่าสูง)</b>${line('ตัวบน', '', x.sbp2)}/${line('ตัวล่าง', '', x.dbp2)}</div></div>`; };

const sugar = (grp, d) => {
  const x = d || {}; const young = grp === '15-34';
  const note = young
    ? '<div class="note">เจาะน้ำตาลปลายนิ้ว <b>เฉพาะ</b>ผู้ที่มีปัจจัยเสี่ยงข้อใดข้อหนึ่ง: BMI ≥ 23 · รอบเอวเกินเกณฑ์ · ญาติสายตรงเป็นเบาหวาน/ความดันสูง · เคยมีความดันสูง — ถ้าไม่มีปัจจัยเสี่ยง ไม่ต้องเจาะ</div>'
    : '<div class="note">อายุ 35–59 ปี <b>เจาะน้ำตาลปลายนิ้วทุกคน</b></div>';
  const extra = young ? '' : `<div class="row">${line('ความเสี่ยงโรคหัวใจและหลอดเลือด CVD risk (%)', 'flex:2', x.cvdRisk)}<span class="fl small">(ถ้าคำนวณจากโปรแกรม Thai CV risk ได้)</span></div>
<div class="row"><b>ไขมันในเลือด</b> <span class="small">(เฉพาะอายุ 45–59 ปี · เว้นผู้ที่รักษาไขมันอยู่)</span>${line('Total Cholesterol (มก./ดล.)', '', x.tc)}${line('HDL (มก./ดล.)', '', x.hdl)}</div>`;
  const fasting = d ? x.fasting !== false : null;
  return `<div class="sec"><div class="st">5. น้ำตาลในเลือด${young ? '' : ' / CVD / ไขมัน'}</div>${note}
<div class="row"><b>สภาพการเจาะ</b> ${opts(['อดอาหาร ≥ 8 ชม.', !!x.glucose && fasting === true], ['ไม่อดอาหาร', !!x.glucose && fasting === false])}${line('น้ำตาลปลายนิ้ว DTX (มก./ดล.)', 'flex:1.4', x.glucose)}</div>
<div class="small">เกณฑ์: อดอาหาร ปกติ &lt;100 · เสี่ยง 100–125 · สงสัย ≥126 &emsp;|&emsp; ไม่อดอาหาร ปกติ &lt;140 · เสี่ยง 140–199 · สงสัย ≥200</div>${extra}</div>`;
};

const counselSum = (num, d, ov) => { const x = d || {}; return `<div class="sec"><div class="st">${num}. ให้คำปรึกษา/แนะนำเรื่อง และสรุป</div>
<div class="r2">${opts(['อาหาร (ลดหวาน มัน เค็ม)', A(x.counsel, 'food')], ['ออกกำลังกาย', A(x.counsel, 'exercise')], ['เลิกบุหรี่', A(x.counsel, 'smoke')], ['ลดเครื่องดื่มแอลกอฮอล์', A(x.counsel, 'alcohol')], ['จัดการความเครียด', A(x.counsel, 'stress')])}</div>
<div class="row"><b>สรุปผลเบื้องต้น</b> ${opts(['ปกติ', ov === 'normal'], ['เสี่ยง', ov === 'risk'], ['สงสัย/ส่งต่อ', ov === 'suspect'])}${line('หมายเหตุ', 'flex:1', x.note)}</div>
<div class="sign"><span>ลงชื่อ อสม. ผู้คัดกรอง ______________________________</span><span>วันที่ ____ / ____ / ________</span></div>
<div class="foot">${d ? `พิมพ์จากข้อมูลที่บันทึกในระบบ${x.screenedBy ? ` (ผู้บันทึก: ${esc(x.screenedBy)})` : ''} — โปรดตรวจสอบกับต้นฉบับก่อนนำเข้า JHCIS` : 'หลังกรอกแล้ว ให้ อสม. บันทึกข้อมูลผ่านแอป (สแกน QR ประจำหมู่บ้าน) — เจ้าหน้าที่จะตรวจสอบก่อนนำเข้า JHCIS'}</div></div>`; };

const ironForm = (d) => { const x = d || {}; return head('โครงการ “สาวไทยแก้มแดง” ผู้หญิงไทยสุขภาพดี “ไร้ภาวะโลหิตจาง”', 'แบบคัดกรองสำหรับ อสม. — หญิงอายุ 13–45 ปี (ได้รับยาเสริมธาตุเหล็ก)', 'หญิง 13–45 ปี') + person('F', d) + `<div class="sec"><div class="st">2. วัดร่างกาย</div>
<div class="row">${line('น้ำหนัก (กก.)', '', x.weight)}${line('ส่วนสูง (ซม.)', '', x.height)}${line('รอบเอว (ซม.)  เกิน ≥ 80', '', x.waist)}${line('ชีพจร (ครั้ง/นาที)', '', x.pulse)}</div>
<div class="row"><b>ความดันโลหิต</b>${line('ตัวบน', 'flex:.8', x.sbp1)}/${line('ตัวล่าง', '', x.dbp1)}${line('น้ำตาลปลายนิ้ว DTX (มก./ดล.)', 'flex:1.6', x.glucose)}<span class="fl" style="flex:.8">${cb('อดอาหาร', !!x.fasting)}</span></div></div>
<div class="sec"><div class="st">3. พฤติกรรม</div>
<div class="r2"><b>การสูบบุหรี่</b> ${opts(['ไม่เคยสูบ', x.smokeStatus === 'never'], ['เคยสูบ เลิกแล้ว', x.smokeStatus === 'former'], ['สูบอยู่', x.smokeStatus === 'current'])}</div>
<div class="r2"><b>การดื่มแอลกอฮอล์</b> ${opts(['ไม่เคยดื่ม', x.alcoholFreq === 'none'], ['เคยดื่ม เลิกแล้ว', x.alcoholFreq === 'former'], ['ดื่มบางครั้ง', x.alcoholFreq === 'sometimes'], ['ดื่มเป็นประจำ', x.alcoholFreq === 'regular'])}</div></div>
<div class="sec"><div class="st">4. สุขภาพจิตและการคัดกรอง</div>
<div class="r2"><b>2Q ซึมเศร้า (2 สัปดาห์ที่ผ่านมา)</b></div>
<div class="r2">${cb('Q1 รู้สึกหดหู่ เศร้า ท้อแท้ สิ้นหวัง', x.q2a)}&emsp;${cb('Q2 รู้สึกเบื่อ ทำอะไรไม่เพลิดเพลินใจ', x.q2b)}</div>
<div class="r2">${cb('Q3 (1 เดือน) ทุกข์ใจจนไม่อยากมีชีวิตอยู่', x.q3)}&emsp;<span class="small">(ถ้า Q1/Q2/Q3 มีข้อใดข้อหนึ่ง = ผิดปกติ ต้องส่งเจ้าหน้าที่ประเมิน 9Q/8Q)</span></div>
<div class="r2"><b>ผลปกติ</b> ${cb('ตรวจเต้านมด้วยตนเอง ผลปกติ', x.breastNormal)} ${cb('ประเมิน 9Q/8Q ผลปกติ ไม่มีแนวโน้มฆ่าตัวตาย', x.mentalNormal)} ${cb('คัดกรองสารกำจัดศัตรูพืช ผลปกติ', x.pesticideNormal)}</div></div>
<div class="sec"><div class="st">ยาเสริมธาตุเหล็กที่จ่าย</div>
<div class="r2">ยาเม็ดเสริมธาตุเหล็กและโฟลิก จำนวน <b>${esc(x.ferrousQty || 52)}</b> เม็ด/ปี — สัปดาห์ละ 1 เม็ด วันเดียวกันทุกสัปดาห์ หลังอาหารหรือก่อนนอน ${cb('จ่ายแล้ว', !!d)}</div>
<div class="small">โครงการนี้ 1 คน / ปีงบประมาณ / ครั้งเดียว — ตรวจชื่อกับรายชื่อ “ยังไม่ทำ” ของหมู่บ้านก่อน</div></div>` + counselSum(5, { ...x, counsel: [], screenedBy: '' }, d ? (x.q2a || x.q2b || x.q3 ? 'suspect' : 'normal') : ''); };

const ncdForm = (sex, grp, d) => {
  const sx = sex === 'M' ? 'ชาย' : 'หญิง'; const ag = grp === '15-34' ? '15–34 ปี' : '35–59 ปี';
  return head('แบบคัดกรองกลุ่มเสี่ยงโรคไม่ติดต่อเรื้อรัง (NCD)', `สำหรับ อสม. — ${sx}อายุ ${ag}`, `${sx} ${ag}`) + person(sex, d) + history(d) + behavior(d) + mental(d) + bodyMeas(sex, d) + sugar(grp, d) + counselSum(6, d, d?.overall);
};

// เลือกแบบที่ตรงกับเพศ/อายุของผู้รับบริการ (null = อยู่นอก 15–59 ปี ไม่มีแบบ)
export function formKeyFor(r) {
  if (r.program === 'iron') return 'iron';
  const sex = r.sex === 'M' ? 'M' : r.sex === 'F' ? 'F' : null; const g = r.ageGroup;
  if (!sex || (g !== '15-34' && g !== '35-59')) return null;
  return `ncd-${sex}-${g === '15-34' ? '15' : '35'}`;
}

const CSS = `${ORG_CSS}@page{size:A4;margin:9mm 10mm}*{box-sizing:border-box}
body{font-family:"Sarabun","TH Sarabun New","Noto Sans Thai",Tahoma,sans-serif;font-size:10.4pt;line-height:1.5;color:#111;margin:0}
.page{page-break-after:always;height:277mm;overflow:hidden}.page:last-child{page-break-after:auto}
.hd{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #111;padding-bottom:3px;margin-bottom:3px}
.t1{font-size:8.5pt;color:#444}.t2{font-size:14pt;font-weight:bold}.t3{font-size:9.5pt}
.tag{border:2px solid #111;border-radius:6px;padding:3px 10px;font-weight:bold;font-size:12pt;white-space:nowrap}
.sec{border:1px solid #888;border-radius:4px;padding:4px 7px;margin:5px 0}
.st{font-weight:bold;background:#eee;margin:-4px -7px 4px;padding:2px 7px;border-bottom:1px solid #888}
.row{display:flex;gap:10px;align-items:flex-end;margin:6px 0;flex-wrap:wrap}
.fl{display:inline-flex;align-items:flex-end;gap:3px;flex:1;min-width:60px}
.fl i{font-style:normal;padding:0 3px;flex:1;border-bottom:1px solid #111;min-width:28px;height:16px}.fl b{white-space:nowrap}
.small{font-size:8.8pt;color:#333}
.bx{display:inline-block;width:12px;height:12px;border:1.3px solid #111;margin-right:3px;vertical-align:-1px;text-align:center;line-height:11px;font-size:11pt;font-weight:bold}
.ck{white-space:nowrap;margin-right:7px}.r2{margin:5px 0}
.g2{display:grid;grid-template-columns:1fr 1fr;gap:1px 8px}
.cid{display:inline-flex}.cid u{display:inline-block;width:20px;height:20px;border:1px solid #111;margin-right:-1px;text-decoration:none;text-align:center;line-height:19px;font-weight:bold}
.note{background:#f5f5f5;border:1px dashed #777;padding:3px 6px;margin:3px 0;font-size:9.4pt}
.sign{display:flex;justify-content:space-between;margin-top:22px}
.foot{margin-top:8px;font-size:8.6pt;color:#444;border-top:1px dotted #888;padding-top:2px}
@media screen{body{background:#ddd}.page{background:#fff;width:210mm;margin:8px auto;padding:9mm 10mm;box-shadow:0 1px 6px #0004}.bar{position:sticky;top:0;background:#222;color:#fff;padding:8px;text-align:center}.bar button{font:inherit;padding:6px 16px;margin:0 4px;cursor:pointer}}
@media print{.bar{display:none}}`;

// items: รายการ key (แบบเปล่า) หรือ { key, data } (แบบดึงข้อมูลจากการคัดกรอง)
export function buildFormsHtml(items) {
  const pages = items.map((it) => (typeof it === 'string' ? { key: it } : it)).map(({ key, data }) => {
    const f = FORM_LIST.find((x) => x.key === key); if (!f) return ''; CUR = data || null;
    return `<div class="page">${f.iron ? ironForm(data) : ncdForm(f.sex, f.grp, data)}</div>`;
  }).join('');
  return `<!doctype html><html lang="th"><head><meta charset="utf-8"><title>แบบคัดกรอง อสม.</title><link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Sarabun:wght@400;700&display=swap" rel="stylesheet"><style>${CSS}</style></head><body><div class="bar">พิมพ์ A4 · ปิดตัวเลือก “ส่วนหัวและท้ายกระดาษ” ·&nbsp;<button onclick="window.print()">พิมพ์</button><button onclick="window.close()">ปิด</button></div>${pages}</body></html>`;
}
