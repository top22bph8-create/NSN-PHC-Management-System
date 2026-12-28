import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase';

// การตั้งค่าแจ้งเตือนไลน์ แยกเป็น 2 เอกสาร:
// - settings/lineNotify      → เก็บ Channel Access Token + Target ID (กลุ่ม/ผู้ใช้ปลายทาง) เขียนได้ฝ่ายเดียว
//                              อ่านไม่ได้เลยแม้แต่ Super Admin (กัน Token รั่วไหล) — Cloud Function ฝั่งเซิร์ฟเวอร์อ่านได้ผ่าน Admin SDK เท่านั้น
// - settings/lineNotifyMeta  → เก็บว่าเปิดใช้งานหรือไม่ และแจ้งเตือนเหตุการณ์ไหนบ้าง (ไม่ลับ อ่านได้ปกติ)
//
// หมายเหตุสำคัญ: LINE ได้ปิดบริการ "LINE Notify" ถาวรตั้งแต่ 31 มี.ค. 2568 (2025) แล้ว
// ระบบนี้จึงเปลี่ยนมาใช้ LINE Messaging API แทน (ต้องมี LINE Official Account ของตัวเอง + Channel Access Token
// และต้องรู้ Target ID ของกลุ่ม/ผู้ใช้ปลายทางที่จะส่งเข้าไป) — ดูขั้นตอนเตรียมทั้งหมดใน README หัวข้อ "แจ้งเตือนไลน์"
// เหตุผลที่ต้องมี Cloud Function คั่นกลาง: LINE Messaging API ไม่อนุญาตให้เว็บเบราว์เซอร์เรียกตรง (ติด CORS)
export const DEFAULT_LINE_EVENTS = { submit: true, decide: true, cancel: false, assignmentReminder: true, loanBorrow: true, loanRepay: true, loanOverdue: true, birthday: true, taxOverdueReminder: true, vehicleSubmit: true, vehicleDecide: true, unitDuty: true };

export async function getLineMeta() {
  const s = await getDoc(doc(db, 'settings', 'lineNotifyMeta'));
  const data = s.exists() ? s.data() : {};
  // รวม (merge) events แบบลึกเสมอ ห้าม spread ค่าที่บันทึกไว้เดิมทับ events ทั้งก้อนตรงๆ
  // มิฉะนั้นเหตุการณ์ใหม่ที่เพิ่งเพิ่มเข้ามาทีหลัง (เช่น assignmentReminder) จะหายไปเงียบๆ สำหรับบัญชีที่เคยบันทึกค่าไว้ก่อนหน้านี้
  // (เป็นสาเหตุที่แจ้งเตือนปฏิทินมอบหมายงานไม่ทำงาน ทั้งที่โค้ดตั้งค่าเริ่มต้นเป็นเปิดไว้)
  return { enabled: false, autoSwitch: true, activeChannel: '1', ...data, events: { ...DEFAULT_LINE_EVENTS, ...(data.events || {}) } };
}

// บันทึก Channel Access Token และ/หรือ Target ID ใหม่ (ใช้ merge เพื่อแก้ทีละช่องได้ โดยไม่ต้องอ่านค่าเดิมกลับมาก่อน
// เพราะกฎความปลอดภัยห้ามอ่านเอกสารนี้แม้แต่ Super Admin) — เว้นช่องไหนว่างไว้ = ไม่แตะค่าเดิมของช่องนั้น
export async function saveLineCredentials({ channelAccessToken, channelAccessToken2, channelAccessToken3, channelAccessToken4, targetId, vehicleTargetId, thaiTargetId }) {
  const patch = { updatedAt: serverTimestamp() };
  if (channelAccessToken) patch.channelAccessToken = channelAccessToken;
  // ไลน์ช่องที่ 2 (สำรอง): ใช้แทนอัตโนมัติเมื่อโควตาช่องแรกเต็ม — ตั้งค่า Target ID/เหตุการณ์แจ้งเตือนชุดเดียวกัน
  if (channelAccessToken2) patch.channelAccessToken2 = channelAccessToken2;
  // ไลน์ช่องที่ 3 (สำรองอีกตัว): ใช้ Target ID และการตั้งค่าแจ้งเตือนชุดเดียวกับช่องอื่น
  if (channelAccessToken3) patch.channelAccessToken3 = channelAccessToken3;
  // ไลน์ช่องที่ 4 (สำรองตัวที่ 3)
  if (channelAccessToken4) patch.channelAccessToken4 = channelAccessToken4;
  if (targetId) patch.targetId = targetId;
  // ไลน์กลุ่มแยกสำหรับระบบขออนุญาตใช้รถ (การ์ดอนุมัติ/ผลพิจารณาของงานรถส่งเข้ากลุ่มนี้ ไม่ปนกับกลุ่มหลัก)
  if (vehicleTargetId) patch.vehicleTargetId = vehicleTargetId;
  // ไลน์กลุ่มแยกสำหรับคลินิกแพทย์แผนไทย (แจ้งเตือนการจองคิวออนไลน์)
  if (thaiTargetId) patch.thaiTargetId = thaiTargetId;
  if (Object.keys(patch).length > 1) await setDoc(doc(db, 'settings', 'lineNotify'), patch, { merge: true });
}

// บันทึกสถานะเปิด/ปิด และเหตุการณ์ที่จะแจ้งเตือน (แก้ได้อิสระจาก Token/Target ID)
export async function saveLineMeta({ enabled, events, autoSwitch }) {
  // merge:true เพื่อไม่ทับ directorUserId ที่ตั้งไว้แยกต่างหาก
  await setDoc(doc(db, 'settings', 'lineNotifyMeta'), { enabled: !!enabled, autoSwitch: autoSwitch !== false, events: { ...DEFAULT_LINE_EVENTS, ...events } }, { merge: true });
}

// สลับช่องไลน์ที่ใช้ส่งทันที ('1' หลัก / '2','3','4' สำรอง) — เขียนเฉพาะฟิลด์นี้ ไม่ทับค่าอื่น (ฟังก์ชันสลับอัตโนมัติก็เขียนฟิลด์เดียวกัน)
export async function setLineActiveChannel(ch) {
  await setDoc(doc(db, 'settings', 'lineNotifyMeta'), { activeChannel: ['1', '2', '3', '4'].includes(String(ch)) ? String(ch) : '1' }, { merge: true });
}

// บันทึก LINE User ID ของ "ผู้อำนวยการ" — ใช้ตรวจสิทธิ์ตอนกดปุ่มอนุมัติ/ไม่อนุมัติในไลน์กลุ่ม (ไม่ลับ อ่านได้ปกติ
// เหมือน lineNotifyMeta ทั้งก้อน) ต้องเป็น LINE User ID ที่ได้จากการคุยกับบอทแบบส่วนตัว (1:1) เท่านั้น ไม่ใช่รหัสกลุ่ม
export async function saveLineDirectorId(directorUserId) {
  await setDoc(doc(db, 'settings', 'lineNotifyMeta'), { directorUserId }, { merge: true });
}

// settings/lineWebhookLog → Cloud Function "lineWebhook" (functions/index.js) เขียนไว้ทุกครั้งที่มีคนพิมพ์ข้อความ
// หรือเพิ่มบอทเข้ากลุ่ม เก็บ Target ID ล่าสุดที่เจอ (ไม่ลับ อ่านได้ปกติ) เพื่อให้หาค่ามาใส่ Target ID ด้านบนได้ง่ายขึ้น
// โดยไม่ต้องไปไล่ดู Cloud Functions Logs เอง
export async function getLineWebhookLog() {
  const s = await getDoc(doc(db, 'settings', 'lineWebhookLog'));
  const targets = s.exists() ? s.data().targets || {} : {};
  return Object.entries(targets)
    .map(([id, v]) => ({ id, ...v }))
    .sort((a, b) => (b.at || '').localeCompare(a.at || ''));
}

// สถานะการส่งไลน์/โควตา (settings/lineStatus เขียนโดย Cloud Function) — ใช้เตือนบนแดชบอร์ดและหน้าตั้งค่า
export async function getLineStatus() {
  const s = await getDoc(doc(db, 'settings', 'lineStatus'));
  return s.exists() ? s.data() : {};
}
