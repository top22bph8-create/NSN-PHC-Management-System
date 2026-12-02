// แบบคัดกรองกระดาษสำหรับ อสม. (A4 หน้าเดียวต่อแบบ) — ฟิลด์ตรงกับแบบฟอร์มในแอป (ScreenWizard / IronFields)
// buildFormsHtml(keys) สร้างเอกสาร HTML เต็มหน้า เปิดในหน้าต่างใหม่แล้วสั่งพิมพ์
export const FORM_LIST = [
  { key: 'ncd-M-15', title: 'NCD ชาย 15–34 ปี', sex: 'M', grp: '15-34' },
  { key: 'ncd-F-15', title: 'NCD หญิง 15–34 ปี', sex: 'F', grp: '15-34' },
  { key: 'ncd-M-35', title: 'NCD ชาย 35–59 ปี', sex: 'M', grp: '35-59' },
  { key: 'ncd-F-35', title: 'NCD หญิง 35–59 ปี', sex: 'F', grp: '35-59' },
  { key: 'iron', title: 'โครงการสาวไทยแก้มแดง หญิง 13–45 ปี', iron: true },
];

const cb = (t) => `<span class="ck"><span class="bx"></span>${t}</span>`;
const opts = (...a) => a.map(cb).join(' ');
const line = (label, w = '') => `<span class="fl" style="${w}"><b>${label}</b><i></i></span>`;
const boxes = (n) => `<span class="cid">${'<u></u>'.repeat(n)}</span>`;
const head = (title, sub, tag) => `<div class="hd"><div><div class="t1">รพ.สต.บ้านหนองสนม</div><div class="t2">${title}</div><div class="t3">${sub}</div></div><div class="tag">${tag}</div></div>`;

const person = (sex) => `<div class="sec"><div class="st">1. ข้อมูลบุคคล</div>
<div class="row">${line('ชื่อ-สกุล', 'flex:2')}${line('วันที่คัดกรอง', 'flex:1')}</div>
<div class="row"><span class="fl"><b>เลขบัตรประชาชน</b>${boxes(13)}</span></div>
<div class="row">${line('วัน/เดือน/ปีเกิด', 'flex:1.2')}${line('อายุ (ปี)', 'flex:.6')}<span class="fl"><b>เพศ</b> ${cb(sex === 'M' ? 'ชาย' : 'หญิง')}</span>${line('เบอร์โทร', 'flex:1')}</div>
<div class="row">${line('หมู่ที่', 'flex:.5')}${line('บ้านเลขที่', 'flex:.7')}<span class="fl"><b>สถานที่คัดกรอง</b> ${cb('ในชุมชน/หมู่บ้าน')} ${cb('ที่ รพ.สต.')}</span></div></div>`;

const history = () => `<div class="sec"><div class="st">ประวัติสุขภาพ (ติ๊กข้อที่ใช่)</div>
<div class="g2">${cb('เคยได้รับการวินิจฉัยเป็นเบาหวานแล้ว')}${cb('เคยได้รับการวินิจฉัยเป็นความดันโลหิตสูงแล้ว')}${cb('พ่อ/แม่/พี่น้อง เป็นเบาหวาน')}${cb('พ่อ/แม่/พี่น้อง เป็นความดันโลหิตสูง')}${cb('เคยวัดความดันได้สูงมาก่อน (ยังไม่ได้วินิจฉัย)')}</div></div>`;

const behavior = () => `<div class="sec"><div class="st">2. พฤติกรรม (เลือกข้อเดียวต่อหัวข้อ)</div>
<div class="r2"><b>การสูบบุหรี่</b> ${opts('ไม่เคยสูบ', 'เลิกแล้ว', 'สูบอยู่ วันละ ____ มวน')}</div>
<div class="r2"><b>การดื่มสุรา</b> ${opts('ไม่เคยดื่ม', 'เลิกดื่มแล้ว ≥ 1 ปี', 'ดื่มบางครั้ง', 'ดื่มเป็นประจำ')}</div>
<div class="r2"><b>ออกกำลังกาย ≥ 150 นาที/สัปดาห์</b> ${opts('เพียงพอ', 'ไม่เพียงพอ')}&emsp;<b>กินหวาน</b> ${opts('น้อย', 'บ่อย')}</div>
<div class="r2"><b>กินเค็ม (ปลาร้า น้ำปลา ของหมักดอง)</b> ${opts('ไม่จัด', 'เค็มจัด')}&emsp;<b>กินผักผลไม้</b> ${opts('เพียงพอ', 'น้อย')}</div>
<div class="r2"><b>อาการที่พบ</b> ${opts('ปัสสาวะบ่อย/กลางคืน', 'กระหายน้ำมาก', 'น้ำหนักลดโดยไม่ทราบสาเหตุ', 'ปวดศีรษะ/เวียนศีรษะบ่อย', 'ตามัว', 'ชาปลายมือปลายเท้า')}</div></div>`;

const mental = () => `<div class="sec"><div class="st">3. สุขภาพจิต — ซึมเศร้า 2Q (2 สัปดาห์ที่ผ่านมา)</div>
<div class="r2"><b>Q1 รู้สึกหดหู่ เศร้า ท้อแท้สิ้นหวัง</b> ${opts('ไม่มี', 'มี')}&emsp;<b>Q2 รู้สึกเบื่อ ทำอะไรก็ไม่เพลิดเพลิน</b> ${opts('ไม่มี', 'มี')}</div>
<div class="r2"><b>คะแนนความเครียด ST-5 (0–15)</b> ${line('คะแนน', 'width:70px')}&emsp;<b>สารเสพติด</b> ${opts('ไม่ใช้', 'ใช้/เคยใช้ใน 3 เดือน')}</div></div>`;

const bodyMeas = (sex) => `<div class="sec"><div class="st">4. วัดร่างกาย</div>
<div class="row">${line('น้ำหนัก (กก.)')}${line('ส่วนสูง (ซม.)')}${line('รอบเอว (ซม.)')}<span class="fl small">เกณฑ์รอบเอวเกิน ≥ ${sex === 'M' ? '90' : '80'} ซม.</span></div>
<div class="row"><b>ความดันโลหิต ครั้งที่ 1</b>${line('ตัวบน')}/${line('ตัวล่าง')}<b style="margin-left:10px">ครั้งที่ 2 (วัดซ้ำหลังพัก 5 นาที เมื่อค่าสูง)</b>${line('ตัวบน')}/${line('ตัวล่าง')}</div></div>`;

const sugar = (grp) => {
  const young = grp === '15-34';
  const note = young
    ? '<div class="note">เจาะน้ำตาลปลายนิ้ว <b>เฉพาะ</b>ผู้ที่มีปัจจัยเสี่ยงข้อใดข้อหนึ่ง: BMI ≥ 23 · รอบเอวเกินเกณฑ์ · ญาติสายตรงเป็นเบาหวาน/ความดันสูง · เคยมีความดันสูง — ถ้าไม่มีปัจจัยเสี่ยง ไม่ต้องเจาะ</div>'
    : '<div class="note">อายุ 35–59 ปี <b>เจาะน้ำตาลปลายนิ้วทุกคน</b></div>';
  const extra = young ? '' : `<div class="row">${line('ความเสี่ยงโรคหัวใจและหลอดเลือด CVD risk (%)', 'flex:2')}<span class="fl small">(ถ้าคำนวณจากโปรแกรม Thai CV risk ได้)</span></div>
<div class="row"><b>ไขมันในเลือด</b> <span class="small">(เฉพาะอายุ 45–59 ปี · เว้นผู้ที่รักษาไขมันอยู่)</span>${line('Total Cholesterol (มก./ดล.)')}${line('HDL (มก./ดล.)')}</div>`;
  return `<div class="sec"><div class="st">5. น้ำตาลในเลือด${young ? '' : ' / CVD / ไขมัน'}</div>${note}
<div class="row"><b>สภาพการเจาะ</b> ${opts('อดอาหาร ≥ 8 ชม.', 'ไม่อดอาหาร')}${line('น้ำตาลปลายนิ้ว DTX (มก./ดล.)', 'flex:1.4')}</div>
<div class="small">เกณฑ์: อดอาหาร ปกติ &lt;100 · เสี่ยง 100–125 · สงสัย ≥126 &emsp;|&emsp; ไม่อดอาหาร ปกติ &lt;140 · เสี่ยง 140–199 · สงสัย ≥200</div>${extra}</div>`;
};

const counselSum = (n) => `<div class="sec"><div class="st">${n}. ให้คำปรึกษา/แนะนำเรื่อง และสรุป</div>
<div class="r2">${opts('อาหาร (ลดหวาน มัน เค็ม)', 'ออกกำลังกาย', 'เลิกบุหรี่', 'ลดเครื่องดื่มแอลกอฮอล์', 'จัดการความเครียด')}</div>
<div class="row"><b>สรุปผลเบื้องต้น</b> ${opts('ปกติ', 'เสี่ยง', 'สงสัย/ส่งต่อ')}${line('หมายเหตุ', 'flex:1')}</div>
<div class="sign"><span>ลงชื่อ อสม. ผู้คัดกรอง ______________________________</span><span>วันที่ ____ / ____ / ________</span></div>
<div class="foot">หลังกรอกแล้ว ให้ อสม. บันทึกข้อมูลผ่านแอป (สแกน QR ประจำหมู่บ้าน) — เจ้าหน้าที่จะตรวจสอบก่อนนำเข้า JHCIS</div></div>`;

const ironForm = () => head('โครงการ “สาวไทยแก้มแดง” ผู้หญิงไทยสุขภาพดี “ไร้ภาวะโลหิตจาง”', 'แบบคัดกรองสำหรับ อสม. — หญิงอายุ 13–45 ปี (ได้รับยาเสริมธาตุเหล็ก)', 'หญิง 13–45 ปี') + person('F') + `<div class="sec"><div class="st">2. วัดร่างกาย</div>
<div class="row">${line('น้ำหนัก (กก.)')}${line('ส่วนสูง (ซม.)')}${line('รอบเอว (ซม.)  เกิน ≥ 80')}${line('ชีพจร (ครั้ง/นาที)')}</div>
<div class="row"><b>ความดันโลหิต</b>${line('ตัวบน', 'flex:.8')}/${line('ตัวล่าง')}${line('น้ำตาลปลายนิ้ว DTX (มก./ดล.)', 'flex:1.6')}<span class="fl" style="flex:.8">${cb('อดอาหาร')}</span></div></div>
<div class="sec"><div class="st">3. พฤติกรรม</div>
<div class="r2"><b>การสูบบุหรี่</b> ${opts('ไม่เคยสูบ', 'เคยสูบ เลิกแล้ว', 'สูบอยู่')}</div>
<div class="r2"><b>การดื่มแอลกอฮอล์</b> ${opts('ไม่เคยดื่ม', 'เคยดื่ม เลิกแล้ว', 'ดื่มบางครั้ง', 'ดื่มเป็นประจำ')}</div></div>
<div class="sec"><div class="st">4. สุขภาพจิตและการคัดกรอง</div>
<div class="r2"><b>2Q ซึมเศร้า (2 สัปดาห์ที่ผ่านมา)</b></div>
<div class="r2">${cb('Q1 รู้สึกหดหู่ เศร้า ท้อแท้ สิ้นหวัง')}&emsp;${cb('Q2 รู้สึกเบื่อ ทำอะไรไม่เพลิดเพลินใจ')}</div>
<div class="r2">${cb('Q3 (1 เดือน) ทุกข์ใจจนไม่อยากมีชีวิตอยู่')}&emsp;<span class="small">(ถ้า Q1/Q2/Q3 มีข้อใดข้อหนึ่ง = ผิดปกติ ต้องส่งเจ้าหน้าที่ประเมิน 9Q/8Q)</span></div>
<div class="r2"><b>ผลปกติ</b> ${cb('ตรวจเต้านมด้วยตนเอง ผลปกติ')} ${cb('ประเมิน 9Q/8Q ผลปกติ ไม่มีแนวโน้มฆ่าตัวตาย')} ${cb('คัดกรองสารกำจัดศัตรูพืช ผลปกติ')}</div></div>
<div class="sec"><div class="st">ยาเสริมธาตุเหล็กที่จ่าย</div>
<div class="r2">Ferrous fumarate 200 มก. จำนวน <b>52</b> เม็ด — 1 เม็ด 3 ครั้ง หลังอาหาร เช้า-เที่ยง-เย็น ${cb('จ่ายแล้ว')}</div>
<div class="small">โครงการนี้ 1 คน / ปีงบประมาณ / ครั้งเดียว — ตรวจชื่อกับรายชื่อ “ยังไม่ทำ” ของหมู่บ้านก่อน</div></div>` + counselSum(5);

const ncdForm = (sex, grp) => {
  const sx = sex === 'M' ? 'ชาย' : 'หญิง'; const ag = grp === '15-34' ? '15–34 ปี' : '35–59 ปี';
  return head('แบบคัดกรองกลุ่มเสี่ยงโรคไม่ติดต่อเรื้อรัง (NCD)', `สำหรับ อสม. — ${sx}อายุ ${ag}`, `${sx} ${ag}`) + person(sex) + history() + behavior() + mental() + bodyMeas(sex) + sugar(grp) + counselSum(6);
};

const CSS = `@page{size:A4;margin:9mm 10mm}*{box-sizing:border-box}
body{font-family:"Sarabun","TH Sarabun New","Noto Sans Thai",Tahoma,sans-serif;font-size:10.4pt;line-height:1.5;color:#111;margin:0}
.page{page-break-after:always;height:277mm;overflow:hidden}.page:last-child{page-break-after:auto}
.hd{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #111;padding-bottom:3px;margin-bottom:3px}
.t1{font-size:8.5pt;color:#444}.t2{font-size:14pt;font-weight:bold}.t3{font-size:9.5pt}
.tag{border:2px solid #111;border-radius:6px;padding:3px 10px;font-weight:bold;font-size:12pt;white-space:nowrap}
.sec{border:1px solid #888;border-radius:4px;padding:4px 7px;margin:5px 0}
.st{font-weight:bold;background:#eee;margin:-4px -7px 4px;padding:2px 7px;border-bottom:1px solid #888}
.row{display:flex;gap:10px;align-items:flex-end;margin:6px 0;flex-wrap:wrap}
.fl{display:inline-flex;align-items:flex-end;gap:3px;flex:1;min-width:60px}
.fl i{flex:1;border-bottom:1px solid #111;min-width:28px;height:16px}.fl b{white-space:nowrap}
.small{font-size:8.8pt;color:#333}
.bx{display:inline-block;width:12px;height:12px;border:1.3px solid #111;margin-right:3px;vertical-align:-1px}
.ck{white-space:nowrap;margin-right:7px}.r2{margin:5px 0}
.g2{display:grid;grid-template-columns:1fr 1fr;gap:1px 8px}
.cid{display:inline-flex}.cid u{display:inline-block;width:20px;height:20px;border:1px solid #111;margin-right:-1px}
.note{background:#f5f5f5;border:1px dashed #777;padding:3px 6px;margin:3px 0;font-size:9.4pt}
.sign{display:flex;justify-content:space-between;margin-top:22px}
.foot{margin-top:8px;font-size:8.6pt;color:#444;border-top:1px dotted #888;padding-top:2px}
@media screen{body{background:#ddd}.page{background:#fff;width:210mm;margin:8px auto;padding:9mm 10mm;box-shadow:0 1px 6px #0004}.bar{position:sticky;top:0;background:#222;color:#fff;padding:8px;text-align:center}.bar button{font:inherit;padding:6px 16px;margin:0 4px;cursor:pointer}}
@media print{.bar{display:none}}`;

export function buildFormsHtml(keys) {
  const list = FORM_LIST.filter((f) => keys.includes(f.key));
  const pages = list.map((f) => `<div class="page">${f.iron ? ironForm() : ncdForm(f.sex, f.grp)}</div>`).join('');
  return `<!doctype html><html lang="th"><head><meta charset="utf-8"><title>แบบคัดกรอง อสม.</title><link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Sarabun:wght@400;700&display=swap" rel="stylesheet"><style>${CSS}</style></head><body><div class="bar">พิมพ์ A4 · ปิดตัวเลือก “ส่วนหัวและท้ายกระดาษ” ·&nbsp;<button onclick="window.print()">พิมพ์</button><button onclick="window.close()">ปิด</button></div>${pages}</body></html>`;
}
