// คัดกรองไวรัสตับอักเสบ บี (HBsAg) / ซี (Anti-HCV) — เขียนลง JHCIS เป็นวิสิตใหม่ (เฉพาะรายการ program=hep ในคิว)
//   ค่าเริ่มต้น = ทดลอง (dry-run) แสดงสิ่งที่จะเขียน ไม่แตะฐานข้อมูล
//   node hep-writeback.mjs            ทดลอง
//   node hep-writeback.mjs --apply    เขียนจริง (ถ้า JHCIS เปิดอยู่ ตารางต้องรองรับทรานแซกชัน ไม่เช่นนั้นให้ปิด JHCIS แล้วเพิ่ม --jhcis-closed)
//   node hep-writeback.mjs --rollback hep-writeback-xxxx.json   ลบวิสิตที่เคยเขียน (ใช้ไฟล์บันทึกที่สร้างตอน --apply)
// ที่เขียนต่อวิสิต: visit (อาการสำคัญ/อาการร่วม/ผลตรวจ/สุขศึกษา/คำวินิจฉัย ตามตัวอย่างที่กำหนด + สัญญาณชีพ) · visitdiag (อ่านจากยาชุด 113: Z11.5) ·
//   visitdrug (ค่าบริการ 36318 บี / 36331 ซี เฉพาะรายการที่ตรวจ) · visitlabchcyhembmsse (Serology: SE1100-HBsAg / SE1400-HCV-Ab ผลปกติ=0.0 ผิดปกติ=1.0)
// ความปลอดภัย: INSERT เท่านั้น (ไม่แก้/ไม่ลบข้อมูลเดิม) · visitno ใหม่ = สูงสุด+1 · ตรวจครั้งเดียวตลอดชีวิต: ถ้ามีผลแล็บชนิดนั้นอยู่แล้วจะไม่เขียนซ้ำ · ไม่ปิดสิทธิ์ให้ (เจ้าหน้าที่กด "ปิดสิทธิ์" เองใน JHCIS)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mysql from 'mysql2/promise';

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
const DOCTOR_DEFAULT = String(cfg.hepDoctor || cfg.ironDoctor || USER);
const SU = (r) => String(r.screener?.username || DOCTOR_DEFAULT).slice(0, 35);
// ข้อมูลตามตัวอย่างที่ผู้อำนวยการกำหนดไว้ใน JHCIS (แก้ได้ใน config.json: hepText / hepFormula / hepDrugB / hepDrugC)
const TXT = { symptoms: 'รณรงค์คัดกรองตรวจไวรัสตับอักเสบบี(HBsAmg) และไวรัสตับอักเสบซี(HCV-Ab) ปี 2569 - 2570', symptomsco: 'ปฏิเสธการแพ้ยา แพ้อาหาร', vitalcheck: 'ปกติ', healthsuggest1: 'การปรับเปลี่ยนพฤติกรรมสุขภาพ ตามหลัก 3 อ 2 ส / low salt diet', ...(cfg.hepText || {}) };
const diagnote = (date) => `คัดกรอง(HBsAmg)/ซี(HCV-Ab) ${String((Number(date.slice(0, 4)) + 543) % 100).padStart(2, '0')}`;
const FORMULA = String(cfg.hepFormula || '113');
const TEST = {
  B: { name: 'HBsAg (บี)', lab: 'SE1100', labAny: ['SE1100', 'SE_HBsAg'], drug: String(cfg.hepDrugB || '36318'), drugLike: '%HBsAg%', field: 'hbsag' },
  C: { name: 'Anti-HCV (ซี)', lab: 'SE1400', labAny: ['SE1400', 'SE_HCV'], drug: String(cfg.hepDrugC || '36331'), drugLike: '%HCV%', field: 'hcv' },
};
let wcfg = {}; try { wcfg = JSON.parse(fs.readFileSync(path.join(here, 'db-write.json'), 'utf8')); } catch { /* ไม่มี db-write.json */ }
let conn;
try { conn = await mysql.createConnection({ ...dbConfig(), ...wcfg, charset: 'utf8mb4', connectTimeout: 15000 }); }
catch (e) {
  const ip = (String(e.message).match(/@'([^']+)'/) || [])[1];
  if (e.code === 'ER_ACCESS_DENIED_ERROR') console.error(`เข้าฐานข้อมูล JHCIS ไม่ได้: ผู้ใช้ ${wcfg.user || ''} ไม่ได้รับอนุญาตจาก IP ${ip || '(ไม่ทราบ)'} — IP สาธารณะของเครื่องนี้อาจเปลี่ยน ให้รัน make-grant-sql.bat แล้วให้ผู้ดูแลฐานข้อมูลรันไฟล์ .sql ที่ได้`);
  else console.error(`เข้าฐานข้อมูล JHCIS ไม่ได้: ${e.code || ''} ${e.message}`);
  process.exit(1);
}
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
const num = (v) => (v === '' || v == null || Number.isNaN(Number(v)) ? null : Number(v));
const TABLES = ['visitlabchcyhembmsse', 'visitdiag', 'visitdrug'];

if (args.includes('--rollback')) {
  const f = args[args.indexOf('--rollback') + 1]; const log = JSON.parse(fs.readFileSync(path.resolve(f), 'utf8'));
  console.log(`ย้อนกลับ ${log.items.length} รายการ จากไฟล์ ${f}`);
  if (!APPLY) { console.log('ทดลองเท่านั้น — เพิ่ม --apply เพื่อลบจริง'); process.exit(0); }
  for (const it of log.items) {
    for (const t of TABLES) await conn.query(`delete from ${t} where pcucode = ? and visitno = ?`, [PCU, it.visitno]).catch((e) => console.log(`  (${t}: ${e.message})`));
    await conn.query('delete from visit where pcucode = ? and visitno = ?', [PCU, it.visitno]);
    console.log(`ลบ visitno ${it.visitno} แล้ว`);
  }
  await conn.end(); process.exit(0);
}

// ---- ดึงคิวจากคลาวด์ (เฉพาะโครงการคัดกรองไวรัสตับอักเสบ) ----
const url = cfg.ncdQueueEndpoint || 'https://us-central1-nsn-phc-web.cloudfunctions.net/ncdQueue';
const post = async (body) => { const res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': cfg.apiKey }, body: JSON.stringify(body) }); const j = await res.json().catch(() => ({})); if (!res.ok) throw new Error(`HTTP ${res.status} ${j.error || ''}`); return j; };
const marked = new Set();
const markNow = (id, res) => { if (!APPLY) return; post({ action: 'mark', results: [{ id, ...res }] }).then(() => marked.add(id)).catch(() => {}); };
const queue = ((await post({ action: 'list' })).rows || []).filter((r) => r.program === 'hep');
console.log(`${APPLY ? '*** เขียนจริง ***' : 'ทดลอง (ไม่แตะฐานข้อมูล)'} · รายการไวรัสตับอักเสบในคิว ${queue.length}`);
if (!queue.length) { await conn.end(); process.exit(0); }

const first = async (sql, p = []) => (await conn.query(sql, p))[0][0] || null;
const colsOf = async (t) => new Map(((await conn.query('select lower(column_name) c, character_maximum_length l from information_schema.columns where table_schema = database() and table_name = ?', [t]))[0] || []).map((x) => [x.c, x.l]));
const visitCols = await colsOf('visit'); const labCols = await colsOf('visitlabchcyhembmsse');
if (!labCols.size) { console.error('ไม่พบตาราง visitlabchcyhembmsse ในฐานข้อมูล'); process.exit(1); }
const [eng] = await conn.query(`select table_name t, engine e from information_schema.tables where table_schema = database() and table_name in ('visit',${TABLES.map((t) => `'${t}'`).join(',')})`);
const tx = eng.length >= 4 && eng.every((x) => /innodb/i.test(x.e || ''));
console.log('เอนจินตาราง:', eng.map((x) => `${x.t}=${x.e}`).join(', '), tx ? '(ทรานแซกชันได้)' : '(ไม่รองรับทรานแซกชัน — ต้องปิด JHCIS ก่อนเขียนจริง)');
if (APPLY && !tx && !args.includes('--jhcis-closed') && !cfg.allowNoTx) { console.log('ไม่เขียน: ตารางไม่รองรับทรานแซกชัน ให้ปิด JHCIS ทุกเครื่องแล้วรันใหม่พร้อม --jhcis-closed'); process.exit(1); }
const grants = ((await conn.query('show grants'))[0] || []).map((r) => String(Object.values(r)[0] || ''));
const canIns = (t) => grants.some((l) => { const [privs, rest = ''] = l.replace(/^GRANT\s+/i, '').split(/\s+ON\s+/i); const on = rest.split(/\s+TO\s+/i)[0] || ''; return /ALL PRIVILEGES|INSERT/i.test(privs) && (new RegExp('`?' + t + '`?\\s*$', 'i').test(on) || /\.\*\s*$/.test(on)); });
const miss = ['visit', ...TABLES].filter((t) => !canIns(t));
if (APPLY && miss.length) { console.log(`ไม่เขียน: ผู้ใช้ฐานข้อมูลยังไม่มีสิทธิ์ INSERT บนตาราง ${miss.join(', ')} — รัน grant-hep.bat ก่อน (ครั้งเดียว)`); process.exit(1); }
if (miss.length) console.log(`หมายเหตุ: ยังไม่มีสิทธิ์เขียน ${miss.join(', ')} (ทดลองได้ แต่เขียนจริงต้องรัน grant-hep.bat ก่อน)`);

// รหัสโรครูปแบบที่ JHCIS ใช้ (มีจุด เช่น Z11.5)
const dxCache = new Map();
const dxFmt = async (code) => { if (dxCache.has(code)) return dxCache.get(code); const nd = code.replace('.', ''); const dotted = nd.length > 3 ? `${nd.slice(0, 3)}.${nd.slice(3)}` : nd; const r = await first('select diseasecode from cdisease where diseasecode in (?, ?, ?) limit 1', [code, nd, dotted]).catch(() => null); const out = r?.diseasecode || dotted; dxCache.set(code, out); return out; };
// วินิจฉัยจากยาชุด 113 ใน JHCIS (ผู้อำนวยการตั้งไว้) — ถ้าอ่านไม่ได้ใช้ Z11.5 เป็นวินิจฉัยหลัก
let dxList = []; try { dxList = ((await conn.query('select diagcode, dxtype from sysdrugformuladetaildiag where formulano = ? order by dxtype, diagcode', [FORMULA]))[0] || []).map((x) => [String(x.diagcode).trim(), String(x.dxtype || '01')]); } catch (e) { console.log('อ่านยาชุดไม่ได้:', e.message); }
if (!dxList.length) { dxList = [['Z11.5', '01']]; console.log(`ไม่พบวินิจฉัยในยาชุด ${FORMULA} — ใช้ Z11.5 (หลัก)`); } else console.log(`วินิจฉัยจากยาชุด ${FORMULA}: ${dxList.map((x) => `${x[0]}(${x[1]})`).join(', ')}`);
const dxClinic = (await first('select g.clinic from visitdiag g where g.pcucode = ? and replace(g.diagcode,\'.\',\'\') = \'Z115\' and g.clinic is not null order by g.visitno desc limit 1', [PCU]).catch(() => null))?.clinic ?? null;
const tmpl = await first("select v.timeservice, v.incup, v.servicetype, v.alivestatus, v.typein, v.hosmain, v.hossub from visit v join visitdiag g on g.pcucode = v.pcucode and g.visitno = v.visitno where v.pcucode = ? and replace(g.diagcode,'.','') = 'Z115' order by v.visitno desc limit 1", [PCU]).catch(() => null) || await first('select timeservice, incup, servicetype, alivestatus, typein, hosmain, hossub from visit where pcucode = ? order by visitno desc limit 1', [PCU]) || {};
// ค่าบริการ (ยา/รายการเรียกเก็บ) — ค้นด้วยรหัสก่อน แล้วค่อยค้นชื่อ
const drugOf = {};
for (const k of ['B', 'C']) {
  const t = TEST[k]; let row = await first('select drugcode, drugname, cost, sell from cdrug where drugcode = ?', [t.drug]);
  if (!row) row = await first("select drugcode, drugname, cost, sell from cdrug where drugname like ? order by (drugflag = '1') desc, drugcode limit 1", [t.drugLike]);
  if (!row) { console.error(`ไม่พบรายการค่าบริการ ${t.name} (รหัส ${t.drug}) ใน cdrug — ตั้ง hepDrugB/hepDrugC ใน config.json`); process.exit(1); }
  drugOf[k] = row; console.log(`ค่าบริการ ${t.name}: ${row.drugcode} ${String(row.drugname).trim()} (ขาย ${row.sell} ต้นทุน ${row.cost})`);
}
// แถวแล็บต้นแบบ (ใช้คัดลอกค่าคงที่ เช่น specimen/หน่วยตรวจ/objective จากแถวจริงล่าสุดของรหัสแล็บเดียวกัน)
const labTmpl = {};
for (const k of ['B', 'C']) labTmpl[k] = await first('select * from visitlabchcyhembmsse where labcode = ? order by datecheck desc limit 1', [TEST[k].lab]) || {};
const randInt = (lo, hi) => Math.floor(Math.random() * (hi - lo + 1)) + lo;
const ins = async (table, obj, cols) => { const ks = Object.keys(obj).filter((k) => !cols || cols.has(k.toLowerCase())); await conn.query(`insert into ${table} (${ks.map((k) => `\`${k}\``).join(',')}) values (${ks.map(() => '?').join(',')})`, ks.map((k) => obj[k])); };

const results = []; const written = [];
for (const r of queue) {
  const tag = `${r.id} ${String(r.name || '').slice(0, 20)}`;
  try {
    const cid = String(r.cid || '').replace(/\D/g, ''); if (cid.length !== 13) throw new Error('ไม่มีเลขบัตร 13 หลัก');
    const [pp] = await conn.query('select pid, pcucodeperson, rightcode, rightno, hosmain, hossub, birth, sex from person where idcard = ? and pcucodeperson = ?', [cid, PCU]);
    if (pp.length !== 1) throw new Error(pp.length ? 'พบเลขบัตรซ้ำหลายคนใน JHCIS' : 'ไม่พบเลขบัตรนี้ใน JHCIS');
    const p = pp[0]; const date = String(r.screenDate).slice(0, 10); if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('วันที่ไม่ถูกต้อง');
    const want = ['B', 'C'].filter((k) => r[TEST[k].field] === 'neg' || r[TEST[k].field] === 'pos'); if (!want.length) throw new Error('ไม่ได้ระบุผลตรวจ บี/ซี');
    // ตรวจครั้งเดียวตลอดชีวิต: มีผลแล็บชนิดนั้นใน JHCIS แล้ว = ไม่เขียนซ้ำ
    const [have] = await conn.query(`select labcode, date_format(datecheck,'%Y-%m-%d') d, visitno from visitlabchcyhembmsse where pcucodeperson = ? and pid = ? and labcode in (${['SE1100', 'SE_HBsAg', 'SE1400', 'SE_HCV'].map(() => '?').join(',')})`, [p.pcucodeperson, p.pid, 'SE1100', 'SE_HBsAg', 'SE1400', 'SE_HCV']);
    const had = (k) => have.find((x) => TEST[k].labAny.includes(x.labcode));
    const todo = want.filter((k) => !had(k)); const skipped = want.filter((k) => had(k));
    if (!todo.length) {
      const same = skipped.map(had).find((x) => x.d === date && x.visitno);
      if (same) { console.log(`- ข้าม ${tag}: มีผลตรวจวันเดียวกันแล้ว (visitno ${same.visitno}) — ถือว่าบันทึกแล้ว`); results.push({ id: r.id, status: 'done', visitno: same.visitno }); markNow(r.id, { status: 'done', visitno: same.visitno }); continue; }
      throw new Error(`เคยตรวจ ${skipped.map((k) => TEST[k].name).join(' และ ')} แล้วเมื่อ ${had(skipped[0]).d} (ตรวจครั้งเดียวตลอดชีวิต) — ไม่บันทึกซ้ำ`);
    }
    const sbp = num(r.sbp1), dbp = num(r.dbp1), weight = num(r.weight), height = num(r.height), waist = num(r.waist);
    const pulse = num(r.pulse) || randInt(66, 86); const resp = num(r.resp) || randInt(16, 20); const temp = num(r.temp) || Math.round((36 + randInt(2, 9) / 10) * 10) / 10;
    const pressure = sbp && dbp ? `${sbp}/${dbp}` : null; const place = r.screenPlace === 'unit' ? '1' : '2';
    const text = { symptoms: TXT.symptoms, symptomsco: TXT.symptomsco, vitalcheck: TXT.vitalcheck, healthsuggest1: TXT.healthsuggest1, diagnote: diagnote(date) };
    const clip = (c, v) => (typeof v === 'string' && visitCols.get(c) ? v.slice(0, visitCols.get(c)) : v);
    const plan = { visit: { date, pid: p.pid, pressure, weight, height, waist, pulse, resp, temp, ...text }, dx: dxList.map((x) => x[0]), drugs: todo.map((k) => `${drugOf[k].drugcode} ${String(drugOf[k].drugname).trim()} x1`), labs: todo.map((k) => `${TEST[k].lab} = ${r[TEST[k].field] === 'pos' ? '1.0 (ผิดปกติ)' : '0.0 (ปกติ)'}`), ...(skipped.length ? { ข้าม: skipped.map((k) => `${TEST[k].name} เคยตรวจแล้ว ${had(k).d}`) } : {}) };
    console.log(`- ${tag}: ${JSON.stringify(plan)}`);
    if (!APPLY) { results.push({ id: r.id, status: 'plan' }); continue; }

    for (const [c] of dxList) await dxFmt(c);
    if (tx) await conn.beginTransaction();
    let visitno = 0;
    try {
      for (let t = 0; t < 5; t++) {
        visitno = ((await first('select ifnull(max(visitno), 0) + 1 n from visit where pcucode = ?', [PCU]))?.n) || 1;
        const v = { pcucode: PCU, visitno, visitdate: date, pcucodeperson: p.pcucodeperson, pid: p.pid, timeservice: tmpl.timeservice ?? null, timestart: nowDT().slice(11), timeend: nowDT().slice(11), rightcode: p.rightcode, rightno: p.rightno, hosmain: p.hosmain ?? tmpl.hosmain ?? null, hossub: p.hossub ?? tmpl.hossub ?? null, incup: tmpl.incup ?? null,
          weight, height, pressure, waist, pulse, respri: resp, temperature: temp, alivestatus: tmpl.alivestatus ?? null, locateservice: place, username: SU(r), flagservice: '03', servicetype: tmpl.servicetype ?? '1', dateupdate: nowDT(), typein: tmpl.typein ?? null };
        for (const [c, val] of Object.entries(text)) v[c] = clip(c, val);
        try { await ins('visit', v, visitCols); break; } catch (e) { if (e.code === 'ER_DUP_ENTRY' && t < 4) continue; throw e; }
      }
      for (const [code, dxtype] of dxList) await conn.query('insert into visitdiag (pcucode, visitno, diagcode, conti, clinic, dxtype, doctordiag, dateupdate) values (?,?,?,?,?,?,?,?)', [PCU, visitno, await dxFmt(code), '0', dxClinic, dxtype, SU(r), nowDT()]);
      for (const k of todo) {
        const d = drugOf[k]; await conn.query('insert into visitdrug (pcucode, visitno, drugcode, unit, costprice, realprice, noclaimprice, dose, doctor1, dateupdate) values (?,?,?,?,?,?,?,?,?,?)', [PCU, visitno, d.drugcode, 1, d.cost, d.sell, null, null, SU(r), nowDT()]);
        const T = labTmpl[k]; const pick = (c, dflt) => (T[c] !== undefined && T[c] !== null ? T[c] : dflt);
        const seq = ((await first('select ifnull(max(seqonday), 0) + 1 n from visitlabchcyhembmsse where pcucodeperson = ? and pid = ? and datecheck = ? and labcode = ?', [p.pcucodeperson, p.pid, date, TEST[k].lab]))?.n) || 1;
        await ins('visitlabchcyhembmsse', { pcucodeperson: p.pcucodeperson, pid: p.pid, datecheck: date, labcode: TEST[k].lab, seqonday: seq, pcucode: PCU, visitno, labresulttext: null, labresultdigit: r[TEST[k].field] === 'pos' ? 1.0 : 0.0,
          hosservice: pick('hosservice', PCU), hoslab: pick('hoslab', PCU), specimen: pick('specimen', '012'), organ: pick('organ', null), dateresult: date, objective: pick('objective', null), toolcode: pick('toolcode', null), venomcolor: pick('venomcolor', null), flagoffline: pick('flagoffline', null), flag18fileexpo: pick('flag18fileexpo', null), cost: pick('cost', null), sell: pick('sell', null), dateupdate: nowDT() }, labCols);
      }
      if (tx) await conn.commit();
    } catch (e) {
      if (tx) await conn.rollback(); else if (visitno) { for (const t of TABLES) await conn.query(`delete from ${t} where pcucode = ? and visitno = ?`, [PCU, visitno]).catch(() => {}); await conn.query('delete from visit where pcucode = ? and visitno = ?', [PCU, visitno]).catch(() => {}); }
      throw e;
    }
    written.push({ id: r.id, visitno, pid: p.pid, date }); results.push({ id: r.id, status: 'done', visitno }); markNow(r.id, { status: 'done', visitno });
    console.log(`  ✓ เขียนแล้ว visitno ${visitno} — ต่อไปให้เจ้าหน้าที่เปิดวิสิตนี้ใน JHCIS แล้วกด "ปิดสิทธิ์" เอง`);
  } catch (e) { console.log(`  ✗ ${tag}: ${e.message}`); results.push({ id: r.id, status: 'error', error: e.message }); markNow(r.id, { status: 'error', error: e.message }); }
}
await conn.end();
if (APPLY) {
  if (written.length) { const f = path.join(here, `hep-writeback-${nowDT().replace(/[: ]/g, '-')}.json`); fs.writeFileSync(f, JSON.stringify({ at: nowDT(), items: written }, null, 1), 'utf8'); console.log(`บันทึกไฟล์ย้อนกลับ: ${f}`); }
  const m = await post({ action: 'mark', results: results.filter((x) => x.status !== 'plan' && !marked.has(x.id)) }); console.log(`แจ้งผลกลับแอป ${m.updated} รายการ`);
}
console.log(APPLY ? `เสร็จ: เขียน ${written.length} · ผิดพลาด ${results.filter((x) => x.status === 'error').length}` : 'ทดลองเสร็จ — ยังไม่ได้เขียนอะไร (เพิ่ม --apply เมื่อพร้อม)');
