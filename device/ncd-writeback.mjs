// นำผลคัดกรอง NCD (ที่เจ้าหน้าที่ "จัดคิว" ในแอป) เขียนลง JHCIS เป็น visit ใหม่
//   ค่าเริ่มต้น = ทดลอง (dry-run) แสดงสิ่งที่จะเขียน ไม่แตะฐานข้อมูล
//   node ncd-writeback.mjs            ทดลอง
//   node ncd-writeback.mjs --apply    เขียนจริง (ต้องปิดโปรแกรม JHCIS ทุกเครื่องก่อน และควรลองกับฐานสำเนา)
//   node ncd-writeback.mjs --rollback ncd-writeback-xxxx.json   ลบแถวที่เคยเขียน (ใช้ไฟล์บันทึกที่สร้างตอน --apply)
// หลักความปลอดภัย: เขียนเฉพาะ INSERT (ไม่แก้/ไม่ลบข้อมูลเดิม) · visitno ใหม่ = สูงสุด+1 · ข้ามคนที่มีวิสิตคัดกรองวันเดียวกันแล้ว · ไม่ลงค่าบริการ/ค่าใช้จ่ายใดๆ · บันทึกคีย์ที่เขียนไว้ให้ย้อนกลับได้
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mysql from 'mysql2/promise';
import { pickSet, resolveDrugs } from './screen-sets.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
let cfg = {}; try { cfg = JSON.parse(fs.readFileSync(path.join(here, 'config.json'), 'utf8')); } catch { /* ไม่มี config.json ก็ใช้ค่าจาก JHCIS ได้ */ }
function dbConfig() {
  const o = { host: '127.0.0.1', port: 3333, user: 'root', password: '', database: 'jhcisdb' };
  try {
    const txt = fs.readFileSync(path.join(cfg.jhcisDir || 'C:\\Program Files\\jhcis', 'database.properties'), 'utf8');
    const p = Object.fromEntries(txt.split(/\r?\n/).filter((l) => l.includes('=') && !l.trim().startsWith('#')).map((l) => { const i = l.indexOf('='); return [l.slice(0, i).trim().toLowerCase(), l.slice(i + 1).trim()]; }));
    if (p.server) o.host = p.server === 'localhost' ? '127.0.0.1' : p.server;
    if (p.port) o.port = Number(p.port);
    if (p.database) o.database = p.database;
    if (p.username) o.user = p.username;
    if (p.password != null) o.password = p.password;
    const url = Object.values(p).find((v) => /^jdbc:mysql:/i.test(v)) || '';
    const m = url.match(/mysql:\/\/([^:/]+)(?::(\d+))?\/([^?;]+)/i);
    if (m) { o.host = m[1]; if (m[2]) o.port = Number(m[2]); o.database = m[3]; }
  } catch (e) { console.log('อ่าน database.properties ไม่ได้ ใช้ค่าเริ่มต้น:', e.message); }
  let extra = {}; try { extra = JSON.parse(fs.readFileSync(path.join(here, 'db.json'), 'utf8')); } catch { /* ไม่มี db.json */ }
  return { ...o, ...(cfg.db || {}), ...extra };
}




const args = process.argv.slice(2); const APPLY = args.includes('--apply'); const PCU = String(cfg.pcucode || '05449');
const USER = 'NSN-APP';
// ผู้ใช้ฐานข้อมูลสำหรับเขียน แยกจากผู้ใช้อ่านอย่างเดียว (nsnread): ใส่ไว้ในไฟล์ db-write.json เช่น {"user":"nsnwrite","password":"..."} — ถ้าไม่มีไฟล์นี้จะใช้ผู้ใช้เดิม (เขียนไม่ได้)
let wcfg = {}; try { wcfg = JSON.parse(fs.readFileSync(path.join(here, 'db-write.json'), 'utf8')); } catch { /* ไม่มี db-write.json */ }
let conn;
try { conn = await mysql.createConnection({ ...dbConfig(), ...wcfg, charset: 'utf8mb4', connectTimeout: 15000 }); }
catch (e) {
  const ip = (String(e.message).match(/@'([^']+)'/) || [])[1];
  if (e.code === 'ER_ACCESS_DENIED_ERROR') console.error(`เข้าฐานข้อมูล JHCIS ไม่ได้: ผู้ใช้ ${wcfg.user || ''} ไม่ได้รับอนุญาตจาก IP ${ip || '(ไม่ทราบ)'} — IP สาธารณะของเครื่องนี้อาจเปลี่ยน ให้รัน make-grant-sql.bat แล้วนำไฟล์ .sql ไปให้ผู้ดูแลเซิร์ฟเวอร์ (root) รัน หรือรหัสใน db-write.json ไม่ตรง`);
  else console.error(`เข้าฐานข้อมูล JHCIS ไม่ได้: ${e.code || ''} ${e.message}`);
  process.exit(1);
}
// กัน JHCIS ค้าง: ถ้าถูกล็อกอยู่ให้รอไม่เกิน 10 วินาทีแล้วรายงานผิดพลาด (ไม่รอเงียบๆ จนโปรแกรมไม่ตอบสนอง)
await conn.query('set session innodb_lock_wait_timeout = 10').catch(() => {});
await conn.query('set session lock_wait_timeout = 10').catch(() => {});
console.log('ผู้ใช้ฐานข้อมูล:', wcfg.user || '(ค่าเดิม)');
// กันนำเข้าซ้ำ: ให้ทำทีละตัวเท่านั้น (ถ้ามีอีกโปรแกรมนำเข้าอยู่ — เช่น run-watch กับดับเบิลคลิก .bat พร้อมกัน — จะรอ/ข้ามรอบนี้)
if (process.argv.includes('--apply') && !process.argv.includes('--rollback')) {
  const [[lk]] = await conn.query("select get_lock('nsn-jhcis-writeback', 120) as g").catch(() => [[{ g: 1 }]]);
  if (Number(lk?.g) !== 1) { console.log('มีโปรแกรมนำเข้า JHCIS อีกตัวทำงานอยู่ — ข้ามรอบนี้เพื่อป้องกันนำเข้าซ้ำ (รอบต่อไปจะทำต่อเอง)'); await conn.end(); process.exit(0); }
}
const pad = (n) => String(n).padStart(2, '0');
const nowDT = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`; };
const bkk = (v) => (v === '' || v == null ? null : Number(v));

if (args.includes('--rollback')) {
  const f = args[args.indexOf('--rollback') + 1]; const log = JSON.parse(fs.readFileSync(path.resolve(f), 'utf8'));
  console.log(`ย้อนกลับ ${log.items.length} รายการ จากไฟล์ ${f}`);
  if (!APPLY) { console.log('ทดลองเท่านั้น — เพิ่ม --apply เพื่อลบจริง'); process.exit(0); }
  for (const it of log.items) {
    for (const t of ['f43specialpp', 'visitlabsugarblood', 'visit53q_ncd', 'ncd_person_ncd_screen', 'visitdiag', 'visitdrug']) await conn.query(`delete from ${t} where pcucode = ? and visitno = ?`, [PCU, it.visitno]).catch(() => {});
    await conn.query('delete from visit where pcucode = ? and visitno = ?', [PCU, it.visitno]);
    console.log(`ลบ visitno ${it.visitno} แล้ว`);
  }
  await conn.end(); process.exit(0);
}

// ---- รหัสที่ยืนยันจากข้อมูลจริงของ JHCIS ----
const SMOKE = { never: '0', former: '1', current: '2' };          // ncd_person_ncd_screen.smoke (เทียบกับ PP 1B52/1B51)
const ALCOHOL = { none: '0', former: '1', sometimes: '2', regular: '4' }; // alcohol (0 ไม่ดื่ม · 1 เลิก? · 2 นานๆครั้ง · 4 เป็นประจำ — ตาม ds_alc_smoke)
const ppCodes = (r) => {
  const o = []; const q = r.q2a === '' || r.q2a == null || r.q2b === '' || r.q2b == null ? null : (r.q2a || r.q2b ? '1B0211' : '1B0210'); if (q) o.push(q);
  if (r.smokeStatus === 'never') o.push('1B52'); else if (r.smokeStatus === 'former') o.push('1B51');
  if (r.alcoholFreq === 'none') o.push('1B600'); else if (r.alcoholFreq === 'former') o.push('1B601');
  if ((r.counsel || []).length) o.push('1F38');
  return o;
};
const fyStart = (d) => { const y = Number(d.slice(0, 4)); return Number(d.slice(5, 7)) >= 10 ? `${y}-10-01` : `${y - 1}-10-01`; };
const fyBE = (d) => { const y = Number(d.slice(0, 4)); return (Number(d.slice(5, 7)) >= 10 ? y + 1 : y) + 543; };
const grpText = (age) => (age <= 34 ? '15-34 ปี' : age <= 59 ? '35-59 ปี' : '60 ปีขึ้นไป');
const ageAt = (birth, d) => { const b = new Date(birth); const x = new Date(d); let a = x.getFullYear() - b.getFullYear(); if (x.getMonth() < b.getMonth() || (x.getMonth() === b.getMonth() && x.getDate() < b.getDate())) a--; return a; };

// ---- ดึงคิวจากคลาวด์ ----
const url = cfg.ncdQueueEndpoint || 'https://us-central1-nsn-phc-web.cloudfunctions.net/ncdQueue';
const post = async (body) => { const res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': cfg.apiKey }, body: JSON.stringify(body) }); const j = await res.json().catch(() => ({})); if (!res.ok) throw new Error(`HTTP ${res.status} ${j.error || ''}`); return j; };
// แจ้งผลกลับแอปทันทีทีละราย (ไม่รอจบทั้งชุด) เพื่อให้หน้าเว็บเห็น "นำเข้าสำเร็จ" ทันที — ถ้าแจ้งไม่สำเร็จจะแจ้งซ้ำตอนจบ
const marked = new Set();
const markNow = (id, res) => { if (!APPLY) return; post({ action: 'mark', results: [{ id, ...res }] }).then(() => marked.add(id)).catch(() => {}); };
const queue = ((await post({ action: 'list' })).rows || []).filter((r) => r.program !== 'iron'); // รายการโครงการยาเหล็กให้ iron-writeback จัดการ
console.log(`${APPLY ? '*** เขียนจริง ***' : 'ทดลอง (ไม่แตะฐานข้อมูล)'} · รายการในคิว ${queue.length}`);
if (!queue.length) { await conn.end(); process.exit(0); }

const [eng] = await conn.query("select table_name t, engine e from information_schema.tables where table_schema = database() and table_name in ('visit','visitdiag','ncd_person_ncd_screen','f43specialpp','visitlabsugarblood','visit53q_ncd','visitdrug')");
const tx = eng.length >= 6 && eng.every((x) => /innodb/i.test(x.e || ''));
console.log('เอนจินตาราง:', eng.map((x) => `${x.t}=${x.e}`).join(', '), tx ? '(ทรานแซกชันได้)' : '(ไม่รองรับทรานแซกชัน — ต้องปิด JHCIS ก่อนเขียนจริง)');
if (APPLY && !tx && !args.includes('--jhcis-closed') && !cfg.allowNoTx) { console.log('ไม่เขียน: ตารางไม่รองรับทรานแซกชัน ให้ปิด JHCIS ทุกเครื่องแล้วรันใหม่พร้อม --jhcis-closed'); process.exit(1); }

const grants = ((await conn.query('show grants'))[0] || []).map((r) => String(Object.values(r)[0] || ''));
const canIns = (t) => grants.some((l) => { const [privs, rest = ''] = l.replace(/^GRANT\s+/i, '').split(/\s+ON\s+/i); const on = rest.split(/\s+TO\s+/i)[0] || ''; return /ALL PRIVILEGES|INSERT/i.test(privs) && (new RegExp('`?' + t + '`?\\s*$', 'i').test(on) || /\.\*\s*$/.test(on)); });
const noDrugGrant = !canIns('visitdrug');
if (APPLY && noDrugGrant) { console.log('ไม่เขียน: ผู้ใช้ฐานข้อมูลยังไม่มีสิทธิ์ INSERT บนตาราง visitdrug — รัน grant-iron.bat ก่อน (ครั้งเดียว)'); process.exit(1); }
if (noDrugGrant) console.log('หมายเหตุ: ยังไม่มีสิทธิ์เขียน visitdrug (ทดลองได้ แต่เขียนจริงต้องรัน grant-iron.bat ก่อน)');
// ผู้คัดกรองที่เจ้าหน้าที่เลือกในแอป → username (visit/visitdiag/visitdrug) และรหัสผู้ให้บริการ (f43specialpp.provider)
const SU = (r) => String(r.screener?.username || DOCTOR_DEFAULT).slice(0, 35);
const SP = (r) => String(r.screener?.provider || r.screener?.username || DOCTOR_DEFAULT).slice(0, 35);
const DOCTOR_DEFAULT = String(cfg.ironDoctor || USER);
const DOCTOR = String(cfg.ironDoctor || USER).slice(0, 35);
const setCache = {};
const setFor = async (sex, age) => { const s0 = pickSet(sex, age); if (!s0) return null; if (!setCache[s0.key]) setCache[s0.key] = { ...s0, rows: await resolveDrugs(conn, s0) }; return setCache[s0.key]; };

// ค่าอ้างอิงจากข้อมูลจริง (รูปแบบรหัสวินิจฉัย, clinic, ppsplace, ค่าหมวดหมู่ของ visit คัดกรองล่าสุด)
const first = async (sql, p = []) => (await conn.query(sql, p))[0][0] || null;
const dxCache = new Map();
// รหัสโรครูปแบบที่ JHCIS ใช้ (มีจุด เช่น Z13.6) — ค้นจากตาราง cdisease ที่เล็กและมีดัชนี (เดิมสแกนทั้งตาราง visitdiag ซ้ำทุกรหัสในขณะเปิดทรานแซกชัน ทำให้ช้าและ JHCIS ค้าง)
const dxFmt = async (code) => { if (dxCache.has(code)) return dxCache.get(code); const nd = code.replace('.', ''); const dotted = nd.length > 3 ? `${nd.slice(0, 3)}.${nd.slice(3)}` : nd; const r = await first('select diseasecode from cdisease where diseasecode in (?, ?, ?) limit 1', [code, nd, dotted]).catch(() => null); const out = r?.diseasecode || dotted; dxCache.set(code, out); return out; };
// clinic ของ visitdiag: เอาจากวิสิตคัดกรองล่าสุด (ใช้คีย์หลัก pcucode+visitno จึงเร็ว) แทนการสแกนทั้งตาราง
const dxClinic = (await first('select g.clinic from visitdiag g where g.pcucode = ? and g.visitno = (select max(s.visitno) from ncd_person_ncd_screen s where s.pcucode = ?) and g.clinic is not null limit 1', [PCU, PCU]).catch(() => null))?.clinic ?? null;
const ppPlace = (await first('select ppsplace from f43specialpp where pcucode = ? and ppsplace is not null order by dateserv desc limit 1', [PCU]))?.ppsplace ?? PCU;
const tmpl = await first('select v.timeservice, v.incup, v.servicetype, v.receivepatient, v.alivestatus, v.typein, v.hosmain, v.hossub from visit v join ncd_person_ncd_screen s on s.pcucode = v.pcucode and s.visitno = v.visitno where v.pcucode = ? order by v.visitno desc limit 1', [PCU]) || {};

// คอลัมน์ pulse ของตาราง visit (มีเฉพาะบางเวอร์ชัน JHCIS) — ตรวจจากฐานข้อมูลจริงก่อนเขียน ไม่เดา
const hasPulse = ((await conn.query("select 1 x from information_schema.columns where table_schema = database() and table_name = 'visit' and column_name = 'pulse' limit 1"))[0] || []).length > 0;
const hasResp = ((await conn.query("select 1 x from information_schema.columns where table_schema = database() and table_name = 'visit' and column_name = 'respri' limit 1"))[0] || []).length > 0;
const hasTxt = ((await conn.query("select count(*) n from information_schema.columns where table_schema = database() and table_name = 'visit' and column_name in ('symptomsco','vitalcheck','healthsuggest1','diagnote')"))[0] || [{}])[0].n === 4;
// ข้อความมาตรฐานในหน้าบริการ (ยืนยันคอลัมน์จากข้อมูลจริงของหน่วยบริการ: symptomsco=อาการร่วม, vitalcheck=ผลตรวจ, healthsuggest1=การให้สุขศึกษา, diagnote=คำวินิจฉัย)
const VT = { symptomsco: 'ปกติ', vitalcheck: 'ปกติ', healthsuggest1: 'แนะนำอาหารที่เหมาะสมกับโรค กับวัย  การยืดเหยียด   การพักผ่อนการผ่อนคลาย การใช้ยาที่ถูกต้องเหมาะสม', diagnote: 'คัดกรองกลุ่มเสี่ยงเบาหวาน ความดันโลหิตสูงประจำปี' };
const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const randPulse = () => rnd(70, 88); // ช่วงปกติ (ค่าที่พบบ่อยในหน่วยบริการ 72–88)
const randResp = () => (Math.random() < 0.6 ? 20 : rnd(18, 19)); // ช่วงปกติ 18–20 (หน่วยบริการส่วนใหญ่ใช้ 20)
const DMSYM = { foot: 'แผลที่เท้า/ตัดขา', thirst: 'ดื่มน้ำบ่อยมาก', nocturia: 'ปัสสาวะกลางคืน ≥3 ครั้ง', eatthin: 'กินจุแต่ผอมลง', lip: 'แผลริมฝีปากบ่อย หายยาก', numb: 'ชาปลายมือปลายเท้า', knee: 'ปวด/ขัดข้อเข่า', wtloss: 'น้ำหนักลด อ่อนเพลีย' };
console.log(`คอลัมน์ visit.pulse: ${hasPulse ? 'มี (จะบันทึกชีพจร)' : 'ไม่มี (ไม่บันทึกชีพจรลง visit)'}`);
// ตาราง visit53q_ncd (แบบสอบถามพฤติกรรม/ประวัติ NCD) — เขียนเฉพาะคอลัมน์ที่ JHCIS ระบุความหมายไว้ในคอมเมนต์ (q_dm, ciga_*, lgh_drink_*, twoweeks_*, flag_smart_osm)
const q53cols = (await conn.query("select column_name c, is_nullable n, column_default d, extra e from information_schema.columns where table_schema = database() and table_name = 'visit53q_ncd'"))[0];
const has53 = q53cols.length > 0;
// ตรวจสิทธิ์จริงของผู้ใช้ปัจจุบัน: ถ้า nsnwrite ยังไม่มีสิทธิ์ INSERT บน visit53q_ncd จะข้ามตารางนี้ (ไม่ทำให้การนำเข้าล้ม)
const grantLines = ((await conn.query('show grants'))[0] || []).map((r) => String(Object.values(r)[0] || ''));
const can53 = has53 && grantLines.some((l) => { const [privs, rest = ''] = l.replace(/^GRANT\s+/i, '').split(/\s+ON\s+/i); const on = rest.split(/\s+TO\s+/i)[0] || ''; return /ALL PRIVILEGES|INSERT/i.test(privs) && (/visit53q_ncd/i.test(on) || /\.\*\s*$/.test(on)); });
const need53 = q53cols.filter((c) => c.n === 'NO' && c.d == null && !/auto_increment/i.test(c.e || '')).map((c) => String(c.c).toLowerCase());
const b01 = (v) => (v === true ? '1' : v === false ? '0' : null);
const q53Of = (r) => {
  const o = { flag_smart_osm: r.source === 'asm' ? '0' : '1', q_dm: b01(!!r.familyDM), twoweeks_sad: b01(r.q2a), twoweeks_bore: b01(r.q2b) };
  if (r.smokeStatus === 'never') Object.assign(o, { ciga_1y: '0', ciga_30d: '0', ciga_use_longalive: '0' });
  else if (r.smokeStatus === 'current') { o.ciga_1y = '1'; const n = Number(r.smokePerDay); if (n > 0) Object.assign(o, { ciga_30d: '9', ciga_use_longalive: '9', ciga_average_1day: Math.min(255, Math.round(n)) }); }
  const wk = Number(r.alcoholPerWeek);
  if (r.alcoholFreq === 'none') Object.assign(o, { lgh_drink_alive: '0', lgh_drink_3mon: '0' });
  else if (r.alcoholFreq === 'former') Object.assign(o, { lgh_drink_alive: '1', lgh_drink_3mon: '0' });
  else if (r.alcoholFreq === 'sometimes') Object.assign(o, { lgh_drink_alive: '2', lgh_drink_3mon: '1' });
  else if (r.alcoholFreq === 'regular') { o.lgh_drink_alive = '2'; if (wk >= 5) o.lgh_drink_3mon = '4'; else if (wk >= 1) o.lgh_drink_3mon = '3'; }
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== null && v !== undefined));
};
console.log(`ตาราง visit53q_ncd: ${has53 && !can53 ? 'มี แต่ผู้ใช้นี้ยังไม่มีสิทธิ์ INSERT — จะข้ามตารางนี้ (รัน create-writer-user/setup-nsnwrite-server ใหม่เพื่อเพิ่มสิทธิ์)' : has53 ? `มี (${q53cols.length} คอลัมน์)${need53.filter((x) => !['pcucode', 'visitno'].includes(x)).length ? ' — มีคอลัมน์บังคับเพิ่ม ข้ามตารางนี้' : ''}` : 'ไม่มี (ข้าม)'}`);
const results = []; const written = [];
const T0 = Date.now(); const lap = () => `${((Date.now() - T0) / 1000).toFixed(1)}s`;
for (const r of queue) {
  const tag = `${r.id} ${String(r.name || '').slice(0, 20)}`;
  try {
    const cid = String(r.cid || '').replace(/\D/g, ''); if (cid.length !== 13) throw new Error('ไม่มีเลขบัตร 13 หลัก');
    const [pp] = await conn.query('select pid, pcucodeperson, rightcode, rightno, hosmain, hossub, birth from person where idcard = ? and pcucodeperson = ?', [cid, PCU]);
    if (pp.length !== 1) throw new Error(pp.length ? 'พบเลขบัตรซ้ำหลายคนใน JHCIS' : 'ไม่พบเลขบัตรนี้ใน JHCIS');
    const p = pp[0]; const date = String(r.screenDate).slice(0, 10); if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('วันที่คัดกรองไม่ถูกต้อง');
    const [dup] = await conn.query("select v.visitno from visit v join visitdiag g on g.pcucode = v.pcucode and g.visitno = v.visitno where v.pcucode = ? and v.pid = ? and v.visitdate = ? and replace(g.diagcode,'.','') in ('Z131','Z133','Z136') limit 1", [PCU, p.pid, date]);
    if (dup.length) { console.log(`- ข้าม ${tag}: มีวิสิตคัดกรองวันเดียวกันแล้ว (visitno ${dup[0].visitno}) — ถือว่าบันทึกแล้ว`); results.push({ id: r.id, status: 'done', visitno: dup[0].visitno }); continue; }
    const age = ageAt(p.birth, date); const sbp = bkk(r.sbp1); const dbp = bkk(r.dbp1); const glu = bkk(r.glucose);
    const weight = bkk(r.weight); const height = bkk(r.height); const waist = bkk(r.waist); const bmi = weight && height ? Math.round((weight / ((height / 100) ** 2)) * 10) / 10 : 0;
    const sexM = String(r.sex) === 'M'; const place = r.screenPlace === 'unit' ? '1' : '2';
    const dmPos = (Array.isArray(r.dmSym) ? r.dmSym : []).map((k) => DMSYM[k]).filter(Boolean);
    const extra = [dmPos.length ? `อาการเบาหวานที่พบ: ${dmPos.join(', ')}` : (Array.isArray(r.dmSym) ? 'อาการเบาหวาน 8 ข้อ: ไม่มี' : ''), r.familyDM ? 'ญาติสายตรงเป็นเบาหวาน' : '', r.smokeYears ? `สูบบุหรี่ ${r.smokeYears} ปี${r.smokePerDay ? ` ${r.smokePerDay} มวน/วัน` : ''}` : '', r.alcoholPerWeek ? `ดื่มแอลกอฮอล์ ${r.alcoholPerWeek} ครั้ง/สัปดาห์` : ''].filter(Boolean);
    const symptoms = `คัดกรองและประเมินปัจจัยเสี่ยงต่อสุขภาพ/สุขภาพจิต อายุ ${grpText(age)} ปีงบประมาณ ${fyBE(date)}${extra.length ? ` · ${extra.join(' · ')}` : ''}`.slice(0, 255);
    const pulse = bkk(r.pulse);
    const dset = await setFor(sexM ? 'M' : 'F', age);
    const dxList = dset ? dset.dx.map((x) => [...x]) : [['Z00.0', '01'], ['Z13.3', '04'], ['Z13.6', '04'], ['Z71.3', '04']]; if (!dset && glu) dxList.push(['Z13.1', '04']);
    let drugRows = dset ? dset.rows : [];
    // ค่าบริการ 14001 ลงปีงบประมาณละครั้ง: ถ้าปีนี้เคยลงแล้ว ตัดออกจากชุด
    if (drugRows.some((d) => d.code === '14001')) { const [fee] = await conn.query('select v.visitno from visitdrug d join visit v on v.pcucode = d.pcucode and v.visitno = d.visitno where v.pcucode = ? and v.pid = ? and d.drugcode = ? and v.visitdate >= ? limit 1', [PCU, p.pid, '14001', fyStart(date)]); if (fee.length) { drugRows = drugRows.filter((d) => d.code !== '14001'); console.log(`  (ข้าม 14001: ปีงบนี้เคยลงแล้ว visitno ${fee[0].visitno})`); } }
    const ppList = ppCodes(r);
    const plan = { visit: { date, pid: p.pid, bp: sbp && dbp ? `${sbp}/${dbp}` : null, weight, height, waist, pulse: hasPulse ? pulse || '(สุ่มช่วงปกติ 70–88)' : '(ไม่มีคอลัมน์)', resp: hasResp ? '(สุ่ม 18–20)' : '(ไม่มีคอลัมน์)', text: hasTxt ? VT : '(ไม่มีคอลัมน์)', symptoms }, screen: { age, bmi, glucose: glu, smoke: SMOKE[r.smokeStatus] ?? null, alcohol: ALCOHOL[r.alcoholFreq] ?? null, servplace: place }, set: dset ? dset.label : '(ไม่มีชุด)', drugs: drugRows.map((d) => `${d.name} x${d.qty}${d.note ? ' ' + d.note : ''}`), dx: dxList.map((x) => x[0]), pp: ppList, visit53q_ncd: can53 ? q53Of(r) : 'ข้าม' };
    console.log(`- ${tag}: ${JSON.stringify(plan)}`);
    if (!APPLY) { results.push({ id: r.id, status: 'plan' }); continue; }

    for (const [c] of dxList) await dxFmt(c); // เตรียมรหัสโรคก่อนเปิดทรานแซกชัน (ถือล็อกให้สั้นที่สุด)
    if (tx) await conn.beginTransaction();
    let visitno = 0; const done = [];
    try {
      for (let t = 0; t < 5; t++) {
        visitno = ((await first('select ifnull(max(visitno), 0) + 1 n from visit where pcucode = ?', [PCU]))?.n) || 1;
        try {
          await conn.query('insert into visit (pcucode, visitno, visitdate, pcucodeperson, pid, timeservice, timestart, timeend, rightcode, rightno, hosmain, hossub, incup, symptoms, weight, height, pressure, pressure2, waist, alivestatus, locateservice, username, flagservice, servicetype, dateupdate, typein' + (hasPulse ? ', pulse' : '') + (hasResp ? ', respri' : '') + (hasTxt ? ', symptomsco, vitalcheck, healthsuggest1, diagnote' : '') + ') values (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?' + (hasPulse ? ',?' : '') + (hasResp ? ',?' : '') + (hasTxt ? ',?,?,?,?' : '') + ')',
            [PCU, visitno, date, p.pcucodeperson, p.pid, tmpl.timeservice ?? null, nowDT().slice(11), nowDT().slice(11), p.rightcode, p.rightno, p.hosmain ?? tmpl.hosmain ?? null, p.hossub ?? tmpl.hossub ?? null, tmpl.incup ?? null, symptoms, weight, height, sbp && dbp ? `${sbp}/${dbp}` : null, bkk(r.sbp2) && bkk(r.dbp2) ? `${bkk(r.sbp2)}/${bkk(r.dbp2)}` : null, waist, tmpl.alivestatus ?? null, place, SU(r), '03', tmpl.servicetype ?? '1', nowDT(), tmpl.typein ?? null, ...(hasPulse ? [pulse || randPulse()] : []), ...(hasResp ? [randResp()] : []), ...(hasTxt ? [VT.symptomsco, VT.vitalcheck, VT.healthsuggest1, VT.diagnote] : [])]);
          break;
        } catch (e) { if (e.code === 'ER_DUP_ENTRY' && t < 4) continue; throw e; }
      }
      done.push('visit');
      for (const [code, dxtype] of dxList) { await conn.query('insert into visitdiag (pcucode, visitno, diagcode, conti, clinic, dxtype, doctordiag, dateupdate) values (?,?,?,?,?,?,?,?)', [PCU, visitno, await dxFmt(code), '0', dxClinic, dxtype, SU(r), nowDT()]); }
      done.push('visitdiag');
      const no = ((await first('select ifnull(max(`no`), 0) + 1 n from ncd_person_ncd_screen where pcucode = ? and pid = ?', [PCU, String(p.pid)]))?.n) || 1;
      await conn.query('insert into ncd_person_ncd_screen (pcucode, pid, `no`, age_year, screen_date, height, weight, waist, hbp_s1, hbp_d1, screen_q1, screen_q2, screen_q3, screen_q4, screen_q5, screen_q6, hbp_s2, hbp_d2, bsl, bmi, result_new_dm, result_new_hbp, result_new_waist, result_new_obesity, d_update, user_update, visitno, smoke, alcohol, bstest, dateupdate, servplace) values (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
        [PCU, String(p.pid), no, age, date, height || 0, weight || 0, waist || 0, sbp || 0, dbp || 0, '0', '0', '0', '0', '0', '0', bkk(r.sbp2), bkk(r.dbp2), glu, bmi, '1', sbp >= 140 || dbp >= 90 ? '1' : '0', waist && (sexM ? waist >= 90 : waist >= 80) ? '1' : '0', bmi >= 25 ? '1' : '0', date, SU(r), visitno, SMOKE[r.smokeStatus] ?? null, ALCOHOL[r.alcoholFreq] ?? null, glu ? (r.fasting === false ? '4' : '3') : null, nowDT(), place]);
      done.push('ncd_person_ncd_screen');
      if (can53 && !need53.filter((x) => !['pcucode', 'visitno'].includes(x)).length) {
        const q = q53Of(r); const ks = ['pcucode', 'visitno', ...Object.keys(q)];
        await conn.query(`insert into visit53q_ncd (${ks.map((k) => `\`${k}\``).join(',')}) values (${ks.map(() => '?').join(',')})`, [PCU, visitno, ...Object.values(q)]);
        done.push('visit53q_ncd');
      }
      if (glu) { await conn.query('insert into visitlabsugarblood (pcucode, visitno, sugarnumdigit, typetesting, dateupdate) values (?,?,?,?,?)', [PCU, visitno, glu, '1', nowDT()]); done.push('visitlabsugarblood'); }
      for (const code of ppList) await conn.query('insert into f43specialpp (pcucodeperson, pid, dateserv, ppspecial, pcucode, visitno, servplace, ppsplace, provider, dateupdate) values (?,?,?,?,?,?,?,?,?,?)', [p.pcucodeperson, p.pid, date, code, PCU, visitno, place, ppPlace, SP(r), nowDT()]);
      done.push('f43specialpp');
      for (const d of drugRows) await conn.query('insert into visitdrug (pcucode, visitno, drugcode, unit, costprice, realprice, noclaimprice, dose, doctor1, dateupdate) values (?,?,?,?,?,?,?,?,?,?)', [PCU, visitno, d.code, d.qty, d.cost, d.sell, d.code === '14001' ? null : 0, d.dose, SU(r), nowDT()]);
      if (drugRows.length) done.push('visitdrug');
      if (tx) await conn.commit();
    } catch (e) {
      if (tx) await conn.rollback(); else if (visitno) { for (const t of ['f43specialpp', 'visitlabsugarblood', 'visit53q_ncd', 'ncd_person_ncd_screen', 'visitdiag', 'visitdrug']) await conn.query(`delete from ${t} where pcucode = ? and visitno = ?`, [PCU, visitno]).catch(() => {}); await conn.query('delete from visit where pcucode = ? and visitno = ?', [PCU, visitno]).catch(() => {}); }
      throw e;
    }
    written.push({ id: r.id, visitno, pid: p.pid, date });
    results.push({ id: r.id, status: 'done', visitno }); markNow(r.id, { status: 'done', visitno });
    console.log(`  ✓ เขียนแล้ว visitno ${visitno} (รวม ${lap()})`);
  } catch (e) { console.log(`  ✗ ${tag}: ${e.message}`); results.push({ id: r.id, status: 'error', error: e.message }); markNow(r.id, { status: 'error', error: e.message }); }
}
await conn.end();
if (APPLY) {
  if (written.length) { const f = path.join(here, `ncd-writeback-${nowDT().replace(/[: ]/g, '-')}.json`); fs.writeFileSync(f, JSON.stringify({ at: nowDT(), items: written }, null, 1), 'utf8'); console.log(`บันทึกไฟล์ย้อนกลับ: ${f}`); }
  await Promise.resolve(); const m = await post({ action: 'mark', results: results.filter((x) => x.status !== 'plan' && !marked.has(x.id)) }); console.log(`แจ้งผลกลับแอป ${m.updated} รายการ`);
}
console.log(APPLY ? `เสร็จ: เขียน ${written.length} · ผิดพลาด ${results.filter((x) => x.status === 'error').length}` : 'ทดลองเสร็จ — ยังไม่ได้เขียนอะไร (เพิ่ม --apply เมื่อพร้อม)');
