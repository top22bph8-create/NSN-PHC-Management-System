import {
  Home, Search, Inbox, Send, ScrollText, Wallet, Armchair, Package, Car, Activity, Users, Settings, CalendarDays, DatabaseBackup,
  ClipboardList, MapPinned, CalendarClock, Megaphone, ShoppingCart, FileSignature, HandCoins, Landmark, Receipt, FileStack,
  Award, KeyRound, Building2, Stethoscope, GraduationCap, HeartHandshake, Globe, Database, ClipboardCheck, Pill, ShieldPlus, IdCard, BadgeCheck, Store, Banknote, Calculator, ShieldCheck, FileBarChart, PersonStanding, Accessibility, Brain, Leaf, Ambulance, Droplets, CalendarCheck, BookOpenCheck, HeartPulse, BarChart3, FileCheck2, UserCheck, Biohazard, FolderOpen,
  Star, MonitorSmartphone, FlaskConical, Bus, ClipboardSignature,
} from 'lucide-react';

export const REGISTRY_LINKS = [
  { key: 'reg-deeka', label: 'ทะเบียนคุมฎีกาเบิกจ่าย', path: '/reg-deeka', icon: FileStack },
  { key: 'reg-orders', label: 'ทะเบียนคำสั่ง', path: '/reg-orders', icon: ScrollText },
  { key: 'reg-announce', label: 'ทะเบียนประกาศ', path: '/reg-announce', icon: Megaphone },
  { key: 'reg-procurement', label: 'ทะเบียนคุมการสั่งซื้อสั่งจ้าง', path: '/reg-procurement', icon: ShoppingCart },
  { key: 'reg-contract-no', label: 'ทะเบียนคุมเลขหนังสือสัญญา', path: '/reg-contract-no', icon: FileSignature },
  { key: 'reg-loan', label: 'ทะเบียนคุมสัญญายืมเงิน', path: '/reg-loan', icon: HandCoins },
  { key: 'reg-cheque', label: 'ทะเบียนคุมการเบิกจ่ายเล่มเช็ค', path: '/reg-cheque', icon: Landmark },
  { key: 'reg-receipt', label: 'ทะเบียนคุมใบเสร็จรับเงิน', path: '/reg-receipt', icon: Receipt },
  { key: 'reg-certificate', label: 'ทะเบียนคุมเลขที่เกียรติบัตร', path: '/reg-certificate', icon: Award },
];

// ===== กลุ่มงานหลัก 11 กลุ่ม (ใช้ทั้งแดชบอร์ดกลางหน้า, หน้ากลุ่ม /group/:key และแถบเมนูซ้าย) =====
// ready=false → ยังไม่เปิดใช้ แสดงเป็น "เร็วๆ นี้" ; module = สิทธิ์ใน src/lib/roles.js (ไม่ใส่ = ทุกบทบาทเห็น)
const R = (key, desc) => { const r = REGISTRY_LINKS.find((x) => x.key === key); return { ...r, desc, ready: true, module: key }; };
// ลิงก์ระบบงาน รพ.สต. Qubit Portal (แสดงเป็นไอคอนเดี่ยวคู่กับ "ภาพรวมงานธุรการ" ในแดชบอร์ด) — ใส่ URL จริงที่นี่
export const QUBIT_PORTAL_URL = 'https://qubitco.online/portal';

// ปุ่มลัดงานเด่นบนแถบเมนูซ้าย (อยู่เหนือกลุ่มงาน)
export const QUICK = [
  { key: 'smart-visit', title: 'Smart Home Visit', sub: 'ระบบเยี่ยมบ้านเชิงรุก', path: '/smart-visit', module: 'smart-visit', emoji: '🏠', tone: 'from-rose-700 to-orange-600' },
  { key: 'telemedicine', title: 'Telemedicine', sub: 'การแพทย์ทางไกล', path: '/telemedicine', module: 'telemedicine', emoji: '📡', tone: 'from-teal-700 to-cyan-600' },
];

export const GROUPS = [
  {
    key: 'admin', title: 'งานธุรการ', emoji: '📋', icon: ClipboardList, tone: 'from-sky-500 to-blue-600', soft: 'bg-sky-50 text-sky-700',
    items: [
      { key: 'incoming', label: 'ทะเบียนหนังสือรับ', path: '/incoming', icon: Inbox, ready: true, module: 'incoming', desc: 'ลงรับหนังสือ ติดตามกำหนดดำเนินการ' },
      { key: 'outgoing', label: 'ทะเบียนหนังสือส่ง', path: '/outgoing', icon: Send, ready: true, module: 'outgoing', desc: 'ออกเลขที่หนังสือส่ง ติดตามสถานะ' },
      R('reg-orders', 'ออกเลขคำสั่ง'),
      R('reg-announce', 'ออกเลขประกาศ'),
      R('reg-contract-no', 'ออกเลขหนังสือสัญญา'),
      R('reg-certificate', 'ออกเลขเกียรติบัตร'),
      { key: 'leave', label: 'ทะเบียนควบคุมวันลา', path: '/leave', icon: CalendarDays, ready: true, module: 'leave', desc: 'ยื่นใบลา อนุมัติ วันลาคงเหลือ' },
      { key: 'survey', label: 'ประเมินความพึงพอใจ', path: '/survey', icon: Star, emoji: '📊', ready: true, module: 'survey', desc: 'แบบประเมินผ่าน QR Code · แดชบอร์ดและรายงานผลความพึงพอใจของผู้รับบริการ' },
      { key: 'vehicle', label: 'ทะเบียนควบคุมยานพาหนะ', path: '/vehicle', icon: Car, ready: true, module: 'vehicle', desc: 'ขอใช้รถ อนุมัติ เลขไมล์' },
    ],
  },
  {
    key: 'finance', title: 'งานการเงินและบัญชี', emoji: '💰', icon: Wallet, tone: 'from-emerald-500 to-teal-600', soft: 'bg-emerald-50 text-emerald-700',
    items: [
      R('reg-deeka', 'ฎีกาเบิกจ่าย ภาษี ประกันสังคม เช็ค'),
      { key: 'reg-budget', label: 'งบประมาณตามหมวดเงินบำรุง', path: '/reg-budget', icon: Banknote, emoji: '💰', ready: true, module: 'reg-budget', desc: 'ตั้งงบต้นปี 12 หมวด ตัดยอดตามฎีกาอัตโนมัติ รายงานงบคงเหลือ' },
      R('reg-procurement', 'ใบสั่งซื้อ/สั่งจ้าง เลขที่เรียงอัตโนมัติ'),
      R('reg-loan', 'สัญญายืมเงิน ติดตามการส่งใช้'),
      R('reg-cheque', 'ควบคุมการเบิกจ่ายเล่มเช็ค'),
      R('reg-receipt', 'ควบคุมใบเสร็จรับเงิน'),
      { key: 'elaas', label: 'ระบบการเงินและบัญชี (New e-LAAS)', path: '/group/finance', href: 'https://laas.dla.go.th', icon: Calculator, tone: 'from-blue-500 to-indigo-600', ready: true, desc: 'ระบบบัญชีคอมพิวเตอร์ อปท. (กรมส่งเสริมการปกครองท้องถิ่น)' },
      { key: 'sso-pay', label: 'ระบบจ่ายเงินประกันสังคมออนไลน์', path: '/group/finance', href: 'https://www.sso.go.th/eservices/esv/login.do', icon: ShieldCheck, tone: 'from-emerald-500 to-green-600', ready: true, desc: 'e-Service สำนักงานประกันสังคม' },
      { key: 'baac', label: 'ระบบ ธกส. (คอร์ปอเรท) BAAC Corporate Banking', path: '/group/finance', href: 'https://corp.inbaac.com/corp-webe/auth/login', icon: Landmark, tone: 'from-green-600 to-lime-600', ready: true, desc: 'โอนจ่ายผ่าน BAAC Corporate' },
      { key: 'ktb', label: 'ระบบ กรุงไทย (คอร์ปอเรท) Krungthai Corporate Online', path: '/group/finance', href: 'https://www.bizgrowing.krungthai.com/corporate/', icon: Building2, tone: 'from-sky-500 to-blue-600', ready: true, desc: 'โอนจ่ายผ่าน Krungthai Corporate' },
      { key: 'qubit-portal', label: 'ระบบงานโรงพยาบาลส่งเสริมสุขภาพตำบล สังกัด อบจ.สกลนคร (Qubit Portal System)', path: '/group/finance', href: QUBIT_PORTAL_URL, icon: Globe, tone: 'from-violet-500 to-purple-600', ready: true, desc: 'Qubit Portal — ระบบงาน รพ.สต. สังกัด อบจ.สกลนคร' },
    ],
  },
  {
    key: 'info', title: 'งานข้อมูลข่าวสารและสารสนเทศ', emoji: '🌐', icon: Globe, tone: 'from-violet-500 to-purple-600', soft: 'bg-violet-50 text-violet-700',
    items: [
      { key: 'daily-close', label: 'ตรวจสอบบริการและปิดสิทธิ์รายวัน', path: '/daily-close', icon: ShieldCheck, emoji: '🚨', special: true, ready: true, module: 'daily-close', tone: 'from-rose-600 to-orange-500', desc: 'ตรวจบริการที่นำเข้า JHCIS วันนี้ทุกโครงการ แล้วพาปิดสิทธิ์ใน J2Claim — ให้บริการ · Authen · ปิดสิทธิ์ · Claim Code ต้องเป็นวันเดียวกัน' },
      { key: 'pop-export', label: 'รายงานประชากรตามเงื่อนไข (ส่งออก Excel)', path: '/pop-export', icon: Activity, ready: true, module: 'pop-export', tone: 'from-violet-600 to-fuchsia-500', desc: 'เลือกกลุ่มอายุ หมู่บ้าน เพศ สิทธิ สถานบริการ แล้วส่งออกรายชื่อและตารางสรุปเป็น Excel' },
      { key: 'pp-fee', label: 'รายงานผลงาน P&P Fee Schedule 2570', path: '/pp-fee', icon: Activity, ready: true, module: 'pp-fee', tone: 'from-emerald-600 to-teal-500', desc: 'ผลงานตามกิจกรรมจาก JHCIS + ประมาณการเงินที่พึงได้รับจาก สปสช.' },
      { key: 'service-stats', label: 'รายงานสถานะการให้บริการของ รพ.สต.', path: '/service-stats', icon: Activity, ready: true, module: 'service-stats', tone: 'from-sky-600 to-cyan-500', desc: 'แดชบอร์ดผู้รับบริการ รายวัน/ช่วงวันที่/รายเดือน/รายปี จาก JHCIS' },
      { key: 'pm-info', label: 'งาน PM ข้อมูลข่าวสาร อำเภอเมืองสกลนคร', path: '/pm-info', icon: FolderOpen, emoji: '🗃️', ready: true, module: 'pm-info', tone: 'from-emerald-600 to-teal-500', desc: 'ระบบตรวจสอบเงินค้างจ่ายจาก รพ.สกลนคร และเครื่องมือร่วมของ รพ.สต. ในอำเภอเมืองสกลนคร' },
      { key: 'rights-registry', label: 'รายงานหมู่บ้านและสิทธิ์การรักษา', path: '/rights-registry', icon: Activity, ready: true, module: 'rights-registry', tone: 'from-emerald-600 to-teal-500', desc: 'หมู่บ้านในเขตรับผิดชอบ จำนวนประชากรและสิทธิ์การรักษาแยกหมู่บ้าน + UC/Wel ตรง–ไม่ตรง กดดูรายชื่อได้' },
      { key: 'ndpmanual', label: 'คู่มือการบันทึก NDP – JHCIS (รพ.สต.บ้านหนองสนม 05449)', path: '/group/info', href: `${import.meta.env.BASE_URL}ndp-manual/index.html`, icon: BookOpenCheck, manual: true, emoji: '📘', tone: 'from-blue-600 to-cyan-500', ready: true, desc: 'คู่มือบันทึก NDP รหัสค่าใช้จ่าย Mapping Error Msg (ปรับปรุงจากต้นฉบับ)' },
      { key: 'jhcis', label: 'โปรแกรม JHCIS', path: '/group/info', protocol: 'jhcis://open', copyText: 'C:\\Program Files\\jhcis\\JHCIS_Launcher.bat', icon: Database, tone: 'from-blue-500 to-indigo-600', ready: true, desc: 'ฐานข้อมูลสุขภาพ รพ.สต. (โปรแกรมในเครื่อง — กดเพื่อเปิด)' },
      { key: 'onestop', label: 'ระบบ NHSO Digital Platform (One Stop Service)', path: '/group/info', href: 'https://iam.nhso.go.th/realms/nhso/protocol/openid-connect/auth?response_type=code&client_id=nhso-digital-platform&redirect_uri=https%3A%2F%2Fserviceunit-nhsodp.nhso.go.th%2Flogin&scope=openid+mobile+email+profile', icon: Store, tone: 'from-teal-500 to-cyan-600', ready: true, desc: 'NHSO Digital Platform / One Stop Service สปสช.' },
      { key: 'oppp', label: 'โปรแกรม OP/PP', path: '/group/info', href: 'https://op.nhso.go.th/op/main/MainWebAction.do', icon: ClipboardCheck, tone: 'from-sky-500 to-cyan-600', ready: true, desc: 'สปสช. บันทึก/ส่งข้อมูลบริการ OP/PP' },
      { key: 'drugcat', label: 'โปรแกรม Drugcatalogue', path: '/group/info', href: 'https://drug.nhso.go.th/drugcatalogue/', icon: Pill, tone: 'from-rose-500 to-pink-600', ready: true, desc: 'บัญชียาและรหัสยา สปสช.' },
      { key: 'sso', label: 'โปรแกรมเบิกประกันสังคม', path: '/group/info', href: 'https://cs10.chi.or.th/ssopupload', icon: ShieldPlus, tone: 'from-emerald-500 to-green-600', ready: true, desc: 'อัปโหลดข้อมูลเบิกประกันสังคม' },
      { key: 'eportal', label: 'ระบบศูนย์กลางบริการระบบงานขึ้นทะเบียน (e-Portal)', path: '/group/info', href: 'https://ossregister.nhso.go.th/#/public-portal', icon: IdCard, tone: 'from-violet-500 to-purple-600', ready: true, desc: 'e-Portal ขึ้นทะเบียน สปสช.' },
      { key: 'eclaim', label: 'โปรแกรมระบบรายงานชดเชยค่าบริการ - กองทุน e-claim', path: '/group/info', href: 'https://monitor.humsolution.com/dashboard', icon: FileBarChart, tone: 'from-fuchsia-500 to-pink-600', ready: true, desc: 'รายงานการชดเชยค่าบริการ e-claim' },
      { key: 'mohp', label: 'ระบบหมอพร้อม Digital ID', path: '/group/info', href: 'https://moph.id.th/oauth/login', icon: HeartPulse, tone: 'from-red-500 to-rose-600', ready: true, desc: 'MOPH Digital ID กระทรวงสาธารณสุข' },
      { key: 'hdc', label: 'ระบบส่งรายงาน HDC จังหวัดสกลนคร', path: '/group/info', href: 'https://hdc.moph.go.th/snk/public/main', icon: BarChart3, tone: 'from-cyan-500 to-blue-600', ready: true, desc: 'Health Data Center สสจ.สกลนคร' },
      { key: 'doctor3', label: 'โปรแกรม 3 หมอ (หมอประจำบ้าน)', path: '/group/info', href: 'https://3doctor.hss.moph.go.th/main/view-doctor01', icon: Stethoscope, tone: 'from-teal-500 to-emerald-600', ready: true, desc: 'ระบบ 3 หมอ สำนักงานปลัดกระทรวงสาธารณสุข (เปิดในแท็บใหม่)' },
      { key: 'eclaimsys', label: 'ระบบ E-CLAIM SYSTEM', path: '/group/info', href: 'https://eclaim.nhso.go.th/webComponent/main/MainWebAction.do', icon: FileCheck2, tone: 'from-orange-500 to-amber-600', ready: true, desc: 'เบิกจ่ายค่าบริการ สปสช.' },
      { key: 'srm', label: 'ระบบตรวจสอบสิทธิ์', path: '/group/info', href: 'https://srmportal.nhso.go.th/', icon: UserCheck, tone: 'from-indigo-500 to-violet-600', ready: true, desc: 'ตรวจสอบสิทธิ์การรักษา สปสช.' },
      { key: 'smt', label: 'ระบบบริหารการเบิกจ่ายกองทุนหลักประกันสุขภาพแห่งชาติ (Smart Money Transfer)', path: '/group/info', href: 'https://smt.nhso.go.th/smtf/#/home/budget/summary', icon: Banknote, tone: 'from-lime-500 to-emerald-600', ready: true, desc: 'SMT สปสช. สรุปงบเบิกจ่ายกองทุน' },
      { key: 'qmsmart', label: 'โปรแกรม QM smart', path: '/group/info', href: 'https://qm-smart.online/qm-smart-uat/login', icon: BadgeCheck, tone: 'from-amber-500 to-orange-600', ready: true, desc: 'ระบบ QM smart' },
      { key: 'authencode', label: 'ตรวจสอบและขอรหัสยืนยันตัวตน (Authen Code) ของ สปสช.', path: '/group/info', href: 'https://authenservice.nhso.go.th/authencode/claimcode', icon: ShieldCheck, tone: 'from-lime-500 to-green-600', ready: true, desc: 'ตรวจสอบและขอรหัสยืนยันตัวตน (Authen Code / Claim Code) สปสช.' },
    ],
  },
  {
    key: 'manage', title: 'งานบริหาร', emoji: '🏛️', icon: Building2, tone: 'from-indigo-500 to-blue-700', soft: 'bg-indigo-50 text-indigo-700',
    items: [
      { key: 'personnel', label: 'ทำเนียบบุคลากร', path: '/personnel', icon: Users, ready: true, module: 'personnel', desc: 'ข้อมูลบุคลากรและประวัติ' },
      { key: 'duty', label: 'แผนเวรนอกเวลาประจำเดือน', path: '/duty', icon: ClipboardList, ready: true, module: 'duty', desc: 'จัดเวรนอกเวลาราชการ' },
    ],
  },
  {
    key: 'assign', title: 'ปฏิทินมอบหมายงาน', emoji: '🗂️', icon: CalendarClock, tone: 'from-amber-500 to-orange-600', soft: 'bg-amber-50 text-amber-700',
    items: [
      { key: 'assignments', label: 'ปฏิทินมอบหมายงาน', path: '/assignments', icon: CalendarClock, ready: true, module: 'assignments', desc: 'มอบหมายงาน ประชุม อบรม หน่วยปฐมพยาบาล' },
    ],
  },
  {
    key: 'supply', title: 'งานครุภัณฑ์-พัสดุ', emoji: '📦', icon: Package, tone: 'from-orange-500 to-red-500', soft: 'bg-orange-50 text-orange-700',
    items: [
      { key: 'equipment', label: 'ครุภัณฑ์', path: '/soon/equipment', icon: Armchair, ready: false },
      { key: 'supplies', label: 'พัสดุ', path: '/soon/supplies', icon: Package, ready: false },
    ],
  },
  {
    key: 'nursing', title: 'งานการพยาบาล', emoji: '🩺', icon: Stethoscope, tone: 'from-rose-500 to-pink-600', soft: 'bg-rose-50 text-rose-700',
    items: [
      { key: 'smart-visit', label: 'Smart Home Visit (ระบบเยี่ยมบ้าน)', path: '/smart-visit', icon: HeartPulse, emoji: '🏠', ready: true, module: 'smart-visit', tone: 'from-rose-600 to-orange-500', desc: 'บันทึกผลเยี่ยมบ้านรายครั้ง สัญญาณชีพ ADL พิกัดบ้าน และติดตามเยี่ยมซ้ำ' },
      { key: 'telemedicine', label: 'Telemedicine (การแพทย์ทางไกล)', path: '/telemedicine', icon: MonitorSmartphone, emoji: '📡', ready: true, module: 'telemedicine', tone: 'from-teal-600 to-cyan-600', desc: 'ทะเบียนบันทึกการให้บริการและนัดคิวปรึกษาแพทย์ทางไกล สรุปยอดเบิก CUP' },
      { key: 'reg-elderly', label: 'ทะเบียนผู้สูงอายุ', path: '/reg-elderly', icon: PersonStanding, ready: true, module: 'reg-elderly', tone: 'from-orange-500 to-amber-500', desc: 'รายชื่อผู้สูงอายุ กรองรายหมู่บ้าน นำเข้า/ส่งออก Excel' },
      { key: 'reg-disabled', label: 'ทะเบียนผู้พิการ', path: '/reg-disabled', icon: Accessibility, ready: true, module: 'reg-disabled', tone: 'from-sky-600 to-blue-600', desc: 'รายชื่อผู้พิการ ประเภท/บัตร/เบี้ยความพิการ กรองรายหมู่บ้าน' },
      { key: 'reg-mental', label: 'ทะเบียนผู้ป่วยจิตเวช', path: '/reg-mental', icon: Brain, ready: true, module: 'reg-mental', tone: 'from-violet-600 to-fuchsia-600', desc: 'รายชื่อผู้ป่วยจิตเวช ความเสี่ยง การกินยา วันนัด กรองรายหมู่บ้าน' },
      { key: 'unit-firstaid', label: 'เวรออกหน่วยปฐมพยาบาล', path: '/unit-firstaid', icon: Ambulance, ready: true, module: 'unit-duty', tone: 'from-red-600 to-orange-500', desc: 'จัดเวรเป็นทีม รันคิวอัตโนมัติ แจ้งไลน์กลุ่ม' },
      { key: 'unit-blood', label: 'เวรออกรับบริจาคโลหิต', path: '/unit-blood', icon: Droplets, ready: true, module: 'unit-duty', tone: 'from-rose-700 to-pink-500', desc: 'ออกครั้งละคน รันคิวอัตโนมัติ แจ้งไลน์กลุ่ม' },
    ],
  },
  {
    key: 'thai', title: 'งานคลินิกแพทย์แผนไทย', emoji: '🌿', icon: Leaf, tone: 'from-emerald-600 to-teal-600', soft: 'bg-emerald-50 text-emerald-700',
    items: [
      { key: 'thai-booking', label: 'ระบบจองคิวบริการแพทย์แผนไทย', path: '/thai-booking', icon: CalendarCheck, ready: true, module: 'thai-booking', tone: 'from-emerald-500 to-teal-600', desc: 'รับจองคิวผ่าน QR Code/ลิงก์ แจ้งเตือนเข้าไลน์กลุ่มแพทย์แผนไทย จัดการคิวรายวัน' },
    ],
  },
  {
    key: 'academic', title: 'งานวิชาการและงานสุขภาพภาคประชาชน', emoji: '🎓', icon: GraduationCap, tone: 'from-cyan-500 to-sky-600', soft: 'bg-cyan-50 text-cyan-700',
    items: [
      { key: 'reg-vhv', label: 'งานอาสาสมัครสาธารณสุขประจำหมู่บ้าน (อสม.)', path: '/reg-vhv', icon: HeartHandshake, emoji: '🦺', ready: true, module: 'reg-vhv', tone: 'from-emerald-600 to-lime-500', desc: 'ทะเบียนรายชื่อ อสม. แยกรายหมู่บ้าน เพิ่ม/แก้ไข/นำเข้า/ส่งออก Excel' },
      { key: 'vhv-signin', label: 'ทะเบียนลงชื่อปฏิบัติงาน อสม.', path: '/vhv-signin', icon: ClipboardSignature, emoji: '✍️', ready: true, module: 'vhv-signin', tone: 'from-emerald-600 to-lime-500', desc: 'ตั้งชื่อกิจกรรม วันที่-เวลา พิมพ์แผ่นลงชื่อให้ อสม. พร้อมปกรายงาน โลโก้ และขนาดตัวอักษรพอดี A4 อัตโนมัติ' },
      { key: 'trip-pansuk', label: 'เที่ยวปันสุข สุขใจ ไปกับ อสม. รพ.สต.บ้านหนองสนม', path: '/trip-pansuk', icon: Bus, emoji: '🚌', ready: true, module: 'trip-pansuk', tone: 'from-sky-600 to-emerald-500', desc: 'ทะเบียนผู้เดินทาง (อสม./เจ้าหน้าที่) เก็บเงิน-นำส่งเงิน เช็คชื่อขึ้นรถ รายชื่อทำประกันภัย รายงาน Excel/PDF และแดชบอร์ด' },
    ],
  },
  {
    key: 'disease', title: 'งานส่งเสริมป้องกันโรค', emoji: '🦠', icon: Activity, tone: 'from-teal-500 to-green-600', soft: 'bg-teal-50 text-teal-700',
    items: [
      { key: 'outbreak', label: 'สอบสวนโรค & แผนที่การระบาด', path: '/outbreak', icon: Biohazard, ready: true, module: 'outbreak', tone: 'from-rose-600 to-orange-500', desc: 'เปิดเคสสอบสวนโรค บันทึกผู้ป่วย/ผู้สัมผัส วิเคราะห์ Person-Time-Place และ Epidemic Curve' },
      { key: 'outbreak-forms', label: 'ตัวอย่างแบบฟอร์มรายงาน', path: '/outbreak/forms', icon: FolderOpen, ready: true, module: 'outbreak', tone: 'from-sky-500 to-indigo-500', desc: 'คลังไฟล์ Word/PDF แบบฟอร์มรายงานต่างๆ อัปโหลด ตั้งชื่อ เปิดดู และลบได้' },
      { key: 'ncd-screening', label: 'ระบบคัดกรองกลุ่มเสี่ยง NCD', path: '/ncd-screening', icon: HeartPulse, emoji: '🩺', ready: true, module: 'ncd-screening', tone: 'from-rose-500 to-red-600', desc: 'คัดกรองเบาหวาน/ความดันโลหิตสูง แยกเกณฑ์ 15–34 และ 35–59 ปี แปลผลอัตโนมัติ บันทึกบนมือถือได้' },
      { key: 'iron-program', label: 'โครงการ “สาวไทยแก้มแดง” ผู้หญิงไทยสุขภาพดี “ไร้ภาวะโลหิตจาง”', path: '/iron-program', icon: Pill, emoji: '🌸', ready: true, module: 'iron-program', tone: 'from-pink-500 to-rose-600', desc: 'หญิงไทย 13–45 ปี แจกยาเหล็ก+โฟลิก คัดกรอง NCD เป้าหมายรายหมู่บ้าน QR อสม. ส่งเข้า JHCIS' },
      { key: 'hep-screening', label: 'คัดกรองไวรัสตับอักเสบ บี และ ซี (HBsAg / Anti-HCV)', path: '/hep-screening', icon: FlaskConical, emoji: '🧪', ready: true, module: 'hep-screening', tone: 'from-amber-500 to-orange-600', desc: 'ผู้เกิดก่อน พ.ศ. 2535 ตรวจครั้งเดียวตลอดชีวิต กดผลปกติ/ผิดปกติ แยก บี-ซี เปิดสิทธิ์ Authen และนำเข้า JHCIS อัตโนมัติ' },
      { key: 'disease', label: 'ส่งเสริมป้องกันควบคุมโรค', path: '/soon/disease', icon: Activity, ready: false },
    ],
  },
  {
    key: 'ltc', title: 'งานดูแลผู้มีภาวะพึ่งพิง LTC', emoji: '🧓', icon: HeartHandshake, tone: 'from-fuchsia-500 to-purple-600', soft: 'bg-fuchsia-50 text-fuchsia-700',
    items: [{ key: 'ltc', label: 'ระบบงานดูแลผู้มีภาวะพึ่งพิง LTC', href: 'https://top22bph8-create.github.io/Nongsanom-LTC/', path: '/group/ltc', icon: HeartHandshake, ready: true, desc: 'เปิดระบบ LTC (เว็บแยก) ในแท็บใหม่' }],
  },
  {
    key: 'visit', title: 'งานเยี่ยมบ้านและงานดูแลผู้ป่วยเชิงรุก', emoji: '🏠', icon: MapPinned, tone: 'from-lime-500 to-green-600', soft: 'bg-lime-50 text-lime-700',
    items: [
      { key: 'homevisit', label: 'แผน/รายงานเยี่ยมบ้านเชิงรุกประจำเดือน', path: '/homevisit', icon: MapPinned, ready: true, module: 'homevisit', desc: 'วางแผนและรายงานการเยี่ยมบ้าน' },
    ],
  },
];

// เมนูผู้ดูแลระบบ (แสดงเฉพาะที่มีสิทธิ์) — ตัด Audit Log ออกแล้ว
export const ADMIN_ITEMS = [
  { key: 'settings', label: 'ตั้งค่าระบบ', path: '/settings', icon: Settings, module: 'settings' },
  { key: 'backup', label: 'สำรอง/กู้คืนข้อมูล', path: '/backup', icon: DatabaseBackup, module: 'backup' },
  { key: 'personnel-users', label: 'ผู้ใช้งาน/อนุมัติสมัครสมาชิก', path: '/users', icon: KeyRound, module: 'users' },
];

// หาว่า path ปัจจุบันอยู่ในกลุ่มงานไหน (ใช้ไฮไลต์เมนูซ้าย)
export const groupOfPath = (pathname) => {
  const g = GROUPS.find((x) => pathname === `/group/${x.key}`);
  if (g) return g.key;
  return GROUPS.find((x) => x.items.some((i) => i.path !== '/' && (pathname === i.path || pathname.startsWith(i.path + '/'))))?.key || null;
};

// รายละเอียดโมดูลที่กำลังพัฒนา (แสดงในหน้า "เร็วๆ นี้")
export const SOON = {
  equipment: { label: 'งานครุภัณฑ์', features: ['ทะเบียนครุภัณฑ์ (เลขครุภัณฑ์เป็นรหัสหลัก)', 'โอนย้าย / จำหน่าย / ซ่อมบำรุง', 'ตรวจสอบครุภัณฑ์ประจำปี', 'รองรับ QR Code/Barcode ในอนาคต'] },
  supplies: { label: 'งานพัสดุ', features: ['ทะเบียนพัสดุ', 'รับพัสดุ / เบิกจ่าย', 'คงเหลือและจุดสั่งซื้อ', 'แจ้งเตือนพัสดุใกล้หมด'] },
  disease: { label: 'งานส่งเสริมป้องกันควบคุมโรค', features: ['บันทึกกิจกรรม/โครงการ ตามหมู่บ้านและกลุ่มเป้าหมาย', 'รายงานตามเดือน ไตรมาส ปีงบประมาณ', 'งานเฝ้าระวังโรค วัคซีน คัดกรอง ไข้เลือดออก ฯลฯ'] },
  'ncd-screening': { label: 'ระบบคัดกรองกลุ่มเสี่ยง NCD', features: ['หน้าจอมือถือสำหรับ อสม. คัดกรองเบาหวาน/ความดันโลหิตสูงประจำปี', 'แยกเกณฑ์ตามช่วงอายุ 15–34 ปี และ 35–59 ปี (ชาย/หญิง)', 'บันทึกพฤติกรรมเสี่ยง (SPECIALPP) และผลวัดร่างกาย/น้ำตาล/ความดัน (NCDSCREEN)', 'แปลผลอัตโนมัติ ปกติ/เสี่ยง/สงสัย', 'ส่งเข้า JHCIS หลังเจ้าหน้าที่อนุมัติ พร้อม ICD-10 และค่าบริการ'] },
  nursing: { label: 'งานการพยาบาล', features: ['กำหนดรายละเอียดงานร่วมกับ ผอ. ในรอบถัดไป'] },
  academic: { label: 'งานวิชาการและงานสุขภาพภาคประชาชน', features: ['กำหนดรายละเอียดงานร่วมกับ ผอ. ในรอบถัดไป'] },
};
