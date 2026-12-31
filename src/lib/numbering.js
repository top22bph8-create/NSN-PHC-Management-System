import { collection, doc, getDoc, getDocs, query, where, runTransaction, serverTimestamp, writeBatch } from 'firebase/firestore';
import { auth, db } from '../firebase';
import { fiscalYearBE } from './thai';

export const DEFAULT_NUMBERING = { digits: 3, era: 'BE', prefixes: {} };

export async function getNumbering() {
  const s = await getDoc(doc(db, 'settings', 'numbering'));
  return { ...DEFAULT_NUMBERING, ...(s.exists() ? s.data() : {}) };
}

export const formatNumber = (n, digits, year, prefix = '') =>
  `${prefix}${String(n).padStart(digits, '0')}/${year}`;

// สร้างเอกสารพร้อมเลขทะเบียนอัตโนมัติ (นับต่อเนื่องภายในปีงบประมาณ ขึ้นปีงบใหม่เริ่ม 001 ใหม่ ข้อมูลปีเก่ายังอยู่)
// ใช้ปีงบประมาณจริง (1 ต.ค. - 30 ก.ย., เดือน ต.ค.-ธ.ค. นับเป็นปีงบถัดไป) ผ่าน fiscalYearBE() เดียวกับที่ใช้กรองรายการทั้งระบบ
// ไม่ใช่ปี พ.ศ./ค.ศ. ตามปฏิทินตรงๆ — แก้ไขจุดนี้เพื่อให้เอกสารที่ลงวันที่ ต.ค.-ธ.ค. นับเลขที่ต่อเนื่องในปีงบที่ถูกต้อง ไม่ไปปนกับปีงบก่อนหน้า
// prefixOverride/digitsOverride: ให้ทะเบียนบางรายการกำหนดรูปแบบเลขที่ตายตัวเฉพาะของตัวเอง
// (เช่น ทะเบียนสัญญาเงินยืมใช้คำนำหน้า "B" + เลข 2 หลัก ("B01/2569"), ทะเบียนเกียรติบัตรใช้เลขไม่เติมศูนย์ ("1/2569"))
// โดยไม่ขึ้นกับค่าตั้งค่ากลางของระบบ (settings/numbering) ที่ใช้ร่วมกับทะเบียนอื่นๆ ส่วนใหญ่
export async function createNumbered({ collectionName, numberField, dateStr, data, prefixOverride, digitsOverride }) {
  const cfg = await getNumbering();
  const fyBE = fiscalYearBE(dateStr);
  const year = cfg.era === 'CE' ? fyBE - 543 : fyBE;
  const prefix = prefixOverride ?? (cfg.prefixes?.[collectionName] || '');
  const digits = digitsOverride ?? cfg.digits;
  const counterRef = doc(db, 'counters', `${collectionName}_${year}`);
  const newRef = doc(collection(db, collectionName));
  let number = '';
  await runTransaction(db, async (tx) => {
    const c = await tx.get(counterRef);
    const next = (c.exists() ? c.data().last : 0) + 1;
    number = formatNumber(next, digits, year, prefix);
    tx.set(counterRef, { last: next, updatedAt: serverTimestamp() });
    tx.set(newRef, {
      ...data,
      [numberField]: number,
      createdAt: serverTimestamp(),
      createdBy: auth.currentUser.email.toLowerCase(),
    });
  });
  return { id: newRef.id, number };
}

// ===== ทะเบียนคุมฎีกา: กำหนดเลขที่เอง + เลื่อนเลขถัดไปอัตโนมัติ =====
const seqOf = (numStr) => { const m = String(numStr || '').match(/(\d+)\/\d+$/) || String(numStr || '').match(/(\d+)/); return m ? Number(m[1]) : 0; };

// ตรวจว่าลำดับ seq ในปีงบ fyVal ถูกใช้แล้วหรือยัง และลำดับสูงสุดปัจจุบัน
export async function checkSeqUsed({ collectionName, numberField, fyVal, seq }) {
  const snap = await getDocs(query(collection(db, collectionName), where('fy', '==', fyVal)));
  let max = 0; let used = null;
  snap.docs.forEach((d) => { const q = seqOf(d.data()[numberField]); if (q > max) max = q; if (q === seq) used = d.data()[numberField]; });
  return { used, max };
}

// สร้างรายการด้วยลำดับที่ระบุ (seq) — รายการเดิมที่ลำดับ >= seq จะเลื่อนไป +1 ทั้งหมดในครั้งเดียว (atomic batch)
export async function createNumberedAtSeq({ collectionName, numberField, fyVal, seq, data, prefixOverride, digitsOverride }) {
  const cfg = await getNumbering();
  const year = cfg.era === 'CE' ? fyVal - 543 : fyVal;
  const prefix = prefixOverride ?? (cfg.prefixes?.[collectionName] || '');
  const digits = digitsOverride ?? cfg.digits;
  const snap = await getDocs(query(collection(db, collectionName), where('fy', '==', fyVal)));
  const rows = snap.docs.map((d) => ({ ref: d.ref, q: seqOf(d.data()[numberField]), no: d.data()[numberField] }));
  const max = rows.reduce((m, r) => Math.max(m, r.q), 0);
  if (!Number.isInteger(seq) || seq < 1 || seq > max + 1) throw new Error(`เลขที่ต้องอยู่ระหว่าง 1 ถึง ${max + 1}`);
  if (rows.length + 1 > 450) throw new Error('จำนวนรายการมากเกินกว่าจะเลื่อนเลขในครั้งเดียว');
  const batch = writeBatch(db);
  const shifted = [];
  rows.filter((r) => r.q >= seq).sort((a, b) => b.q - a.q).forEach((r) => {
    const nn = formatNumber(r.q + 1, digits, year, prefix);
    batch.update(r.ref, { [numberField]: nn });
    shifted.push(`${r.no} → ${nn}`);
  });
  const newRef = doc(collection(db, collectionName));
  const number = formatNumber(seq, digits, year, prefix);
  batch.set(newRef, { ...data, [numberField]: number, createdAt: serverTimestamp(), createdBy: auth.currentUser.email.toLowerCase() });
  batch.set(doc(db, 'counters', `${collectionName}_${year}`), { last: max + 1, updatedAt: serverTimestamp() });
  await batch.commit();
  return { id: newRef.id, number, shifted };
}

// ===== แทรกเลขที่ทะเบียนย้อนหลัง (ใช้ได้กับทุกทะเบียนที่ใช้ createNumbered() ด้านบน) =====
// แกะรูปแบบเลขที่เดิม เช่น "001/2569" หรือมีคำนำหน้า "ธร001/2569" -> {prefix:'ธร', base:'001', year:'2569'}
// (ไม่รองรับเลขที่ที่ถูกแทรกไปแล้ว เช่น "001.1/2569" เพราะแทรกซ้อนอีกชั้นจะสับสน ใช้ได้เฉพาะเลขที่ "หลัก" เท่านั้น)
export function parseRegNumber(numStr) {
  const s = String(numStr || '').trim();
  const m = s.match(/^(\D*)(\d+)\/(\d+)$/);
  if (!m) return null;
  return { prefix: m[1], base: m[2], year: m[3] };
}

// แทรกเลขที่ใหม่หลังเลขที่เดิมที่ใช้ไปแล้ว เช่นเดิมเลขที่ 001/2569 ถูกใช้ไปแล้ว แทรกใหม่จะได้ 001.1/2569, 001.2/2569 ไปเรื่อยๆ
// นับแยกตัวนับต่อ "เลขที่เดิม" แต่ละเลขที่ (ไม่ปนกับตัวนับเลขที่หลักของทะเบียน) จึงไม่กระทบลำดับเลขที่ปกติที่ออกต่อไป
export async function insertRegNumbered({ collectionName, numberField, baseNumber, data }) {
  const parsed = parseRegNumber(baseNumber);
  if (!parsed) throw new Error('รูปแบบเลขที่เดิมไม่ถูกต้อง ไม่สามารถแทรกเลขที่ได้');
  const counterRef = doc(db, 'counters', `${collectionName}_insert_${parsed.year}_${parsed.base}`);
  const newRef = doc(collection(db, collectionName));
  let number = '';
  await runTransaction(db, async (tx) => {
    const c = await tx.get(counterRef);
    const idx = (c.exists() ? c.data().last : 0) + 1;
    number = `${parsed.prefix}${parsed.base}.${idx}/${parsed.year}`;
    tx.set(counterRef, { last: idx, updatedAt: serverTimestamp() });
    tx.set(newRef, {
      ...data,
      [numberField]: number,
      createdAt: serverTimestamp(),
      createdBy: auth.currentUser.email.toLowerCase(),
    });
  });
  return { id: newRef.id, number };
}

// ===== เลขทะเบียนหนังสือส่ง: รูปแบบตายตัวของหน่วยงาน (ไม่ผูกกับการตั้งค่าเลขทะเบียนทั่วไป) =====
export const ORG_DOC_CODE = 'สน 51006.24';

export const formatOutgoing = (seq, insertSeq = 0) =>
  `${ORG_DOC_CODE}/${seq}${insertSeq ? `.${insertSeq}` : ''}`;

// ออกเลขที่หนังสือส่งถัดไป รันต่อเนื่องตามปีงบประมาณ (ไม่ขึ้นปีใหม่กลางทาง ไม่มีเลขปีต่อท้าย)
export async function createOutgoingNumbered({ fy, data }) {
  const counterRef = doc(db, 'counters', `outgoing_seq_${fy}`);
  const newRef = doc(collection(db, 'outgoing'));
  let number = '';
  let seq = 0;
  // เลขถัดไป = เลขสูงสุดของ "รายการที่มีอยู่จริง" ในปีงบนี้ + 1 (ไม่ยึดตัวนับเก่า) — กันเลขข้ามเมื่อเคยลบรายการทดสอบ/รายการที่ผิดไปแล้ว
  // (เดิมใช้ตัวนับอย่างเดียว ทำให้ลบรายการเลขที่ 1-2 แล้วรายการใหม่ได้เลขที่ 3) ส่วนช่องว่างกลางเล่มที่เกิดจากการลบจะไม่ถูกเติม
  const existing = await getDocs(query(collection(db, 'outgoing'), where('fy', '==', fy)));
  const maxExisting = existing.docs.reduce((m, d) => { const x = d.data(); return x.insertSeq ? m : Math.max(m, Number(x.baseSeq) || 0); }, 0);
  await runTransaction(db, async (tx) => {
    const c = await tx.get(counterRef);
    seq = maxExisting + 1;
    number = formatOutgoing(seq);
    tx.set(counterRef, { last: seq, updatedAt: serverTimestamp() });
    tx.set(newRef, {
      ...data,
      fy,
      sendNo: number,
      baseSeq: seq,
      insertSeq: 0,
      createdAt: serverTimestamp(),
      createdBy: auth.currentUser.email.toLowerCase(),
    });
  });
  return { id: newRef.id, number };
}

// แทรกเลขที่ย้อนหลังในเลขที่ที่ออกไปแล้ว (เช่น /20 ที่ใช้ไปแล้ว -> แทรกใหม่เป็น /20.1, /20.2, ...)
export async function insertOutgoingNumbered({ fy, baseSeq, data }) {
  const counterRef = doc(db, 'counters', `outgoing_insert_${fy}_${baseSeq}`);
  const newRef = doc(collection(db, 'outgoing'));
  let number = '';
  let idx = 0;
  await runTransaction(db, async (tx) => {
    const c = await tx.get(counterRef);
    idx = (c.exists() ? c.data().last : 0) + 1;
    number = formatOutgoing(baseSeq, idx);
    tx.set(counterRef, { last: idx, updatedAt: serverTimestamp() });
    tx.set(newRef, {
      ...data,
      fy,
      sendNo: number,
      baseSeq: Number(baseSeq),
      insertSeq: idx,
      createdAt: serverTimestamp(),
      createdBy: auth.currentUser.email.toLowerCase(),
    });
  });
  return { id: newRef.id, number };
}
