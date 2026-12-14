// นำเข้าเลขบัตรประชาชน อสม. จากไฟล์ Excel (สปสช./สสจ.) → จับคู่ด้วยชื่อ-สกุล → ใส่ในทะเบียน อสม. และรายชื่อผู้เดินทางเที่ยวปันสุข
// คอลัมน์ที่ใช้: คำนำหน้าชื่อ, ชื่อ, นามสกุล, เลขบัตรประชาชน, (หน่วยงานบริการสุขภาพ — ใช้กรองเฉพาะหน่วยของเรา)
import { useEffect, useMemo, useRef, useState } from 'react';
import { collection, doc, onSnapshot, serverTimestamp, writeBatch } from 'firebase/firestore';
import { Loader2, Upload } from 'lucide-react';
import { db } from '../firebase';
import { splitPrefix } from '../lib/people';
import { writeAudit } from '../lib/audit';
import { Modal } from './ui';

const OUR_UNIT = 'หนองสนม';
const norm = (s) => String(s ?? '').normalize('NFC').replace(/[\s​.]/g, '');
const nameKey = (full) => { const { rest } = splitPrefix(full); return norm(rest); };
const validId = (id) => { if (!/^\d{13}$/.test(id)) return false; let s = 0; for (let i = 0; i < 12; i += 1) s += Number(id[i]) * (13 - i); return (11 - (s % 11)) % 10 === Number(id[12]); };
const lev = (a, b) => { if (Math.abs(a.length - b.length) > 1) return 9; const d = Array.from({ length: a.length + 1 }, (_, i) => [i]); for (let j = 1; j <= b.length; j += 1) d[0][j] = j; for (let i = 1; i <= a.length; i += 1) for (let j = 1; j <= b.length; j += 1) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[a.length][b.length]; };

export default function VhvIdImport({ onClose, say }) {
  const [vhv, setVhv] = useState(null); const [trav, setTrav] = useState([]); const [xl, setXl] = useState(null); const [fileName, setFileName] = useState('');
  const [onlyOurs, setOnlyOurs] = useState(true); const [sel, setSel] = useState({}); const [busy, setBusy] = useState(false); const fileRef = useRef();
  useEffect(() => onSnapshot(collection(db, 'reg-vhv'), (s) => setVhv(s.docs.map((d) => ({ id: d.id, ...d.data() }))), (e) => say({ type: 'error', text: e.message })), []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => onSnapshot(collection(db, 'tripTravelers'), (s) => setTrav(s.docs.map((d) => ({ id: d.id, ...d.data() }))), () => {}), []);

  const load = async (file) => {
    try {
      const XLSX = await import('xlsx'); const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' }); const out = [];
      wb.SheetNames.forEach((sn) => XLSX.utils.sheet_to_json(wb.Sheets[sn], { header: 1, raw: false, defval: '' }).slice(1).forEach((r) => {
        const [pre, fn, ln, id, unit] = r; if (!fn && !ln) return;
        out.push({ prefix: String(pre || '').trim(), name: `${String(fn).trim()} ${String(ln).trim()}`, key: norm(`${fn}${ln}`), id: String(id || '').replace(/\D/g, ''), unit: String(unit || '') });
      }));
      setXl(out); setFileName(file.name); setSel({});
    } catch (e) { say({ type: 'error', text: `อ่านไฟล์ไม่สำเร็จ: ${e.message}` }); }
  };

  const res = useMemo(() => {
    if (!xl || !vhv) return null;
    const src = xl.filter((x) => !onlyOurs || x.unit.includes(OUR_UNIT));
    const byKey = new Map(); src.forEach((x) => { if (!byKey.has(x.key)) byKey.set(x.key, []); byKey.get(x.key).push(x); });
    const items = []; const used = new Set();
    vhv.forEach((v) => {
      const k = nameKey(`${v.namePrefix || ''}${v.name || ''}`) ; const hit = byKey.get(k);
      let x = hit?.[0]; let fuzzy = false; if (hit) used.add(k);
      if (!x) { for (const [kk, arr] of byKey) if (!used.has(kk) && lev(k, kk) <= 1) { x = arr[0]; fuzzy = true; break; } }
      const cur = String(v.idCard || '').replace(/\D/g, '');
      if (!x) { items.push({ v, status: 'none', cur }); return; }
      const bad = !validId(x.id);
      const st = fuzzy ? 'fuzzy' : bad ? 'bad' : !cur ? 'add' : cur === x.id ? 'same' : 'diff';
      items.push({ v, x, status: st, cur });
    });
    const matchedKeys = new Set(items.filter((i) => i.x).map((i) => i.x.key));
    return { items, unmatchedXl: src.filter((x) => !matchedKeys.has(x.key)), total: src.length };
  }, [xl, vhv, onlyOurs]);

  useEffect(() => { if (res) setSel(Object.fromEntries(res.items.filter((i) => i.status === 'add').map((i) => [i.v.id, true]))); }, [res]);
  const cnt = (s) => res?.items.filter((i) => i.status === s).length || 0;
  const chosen = res?.items.filter((i) => sel[i.v.id] && i.x) || [];

  const apply = async () => {
    if (!chosen.length) return; setBusy(true);
    try {
      let n = 0; let tn = 0; let b = writeBatch(db); let ops = 0;
      const flush = async () => { if (ops) { await b.commit(); b = writeBatch(db); ops = 0; } };
      for (const i of chosen) {
        b.update(doc(db, 'reg-vhv', i.v.id), { idCard: i.x.id, updatedAt: serverTimestamp() }); ops += 1; n += 1;
        trav.filter((t) => t.group !== 'staff' && (t.refId === i.v.id || (!t.refId && nameKey(t.name) === nameKey(`${i.v.namePrefix || ''}${i.v.name || ''}`)))).forEach((t) => { b.update(doc(db, 'tripTravelers', t.id), { idCard: i.x.id }); ops += 1; tn += 1; });
        if (ops >= 400) await flush();
      }
      await flush();
      writeAudit({ action: 'update', module: 'reg-vhv', label: `นำเข้าเลขบัตร อสม. จาก Excel "${fileName}" ${n} ราย` }).catch(() => {});
      say({ text: `ใส่เลขบัตรให้ อสม. ${n} ราย (และรายชื่อผู้เดินทาง ${tn} รายการ) เรียบร้อย` }); onClose();
    } catch (e) { say({ type: 'error', text: e.message }); setBusy(false); }
  };

  const St = { add: ['เพิ่มเลขบัตร', 'bg-emerald-100 text-emerald-700'], same: ['มีเลขเดียวกันแล้ว', 'bg-slate-100 text-slate-600'], diff: ['เลขต่างจากที่มี', 'bg-red-100 text-red-700'], fuzzy: ['ชื่อใกล้เคียง (ตรวจสอบ)', 'bg-amber-100 text-amber-700'], bad: ['เลขในไฟล์ไม่ถูกต้อง', 'bg-red-100 text-red-700'], none: ['ไม่พบในไฟล์', 'bg-slate-100 text-slate-500'] };
  return (
    <Modal title="นำเข้าเลขบัตรประชาชน อสม. จากไฟล์ Excel" onClose={onClose} wide footer={<button className="btn btn-primary w-full" disabled={busy || !chosen.length} onClick={apply}>{busy && <Loader2 className="h-4 w-4 animate-spin" />} บันทึกเลขบัตรที่เลือก {chosen.length} ราย</button>}>
      <div className="space-y-3 text-sm">
        <div className="flex flex-wrap items-center gap-3">
          <input ref={fileRef} type="file" accept=".xlsx,.xls" className="hidden" onChange={(e) => e.target.files[0] && load(e.target.files[0])} />
          <button className="btn btn-outline" onClick={() => fileRef.current.click()}><Upload className="h-4 w-4" /> เลือกไฟล์ Excel</button>
          <span className="text-slate-500">{fileName || 'คอลัมน์: คำนำหน้า, ชื่อ, นามสกุล, เลขบัตรประชาชน, หน่วยงานบริการสุขภาพ'}</span>
          <label className="flex items-center gap-1.5"><input type="checkbox" checked={onlyOurs} onChange={(e) => setOnlyOurs(e.target.checked)} /> เฉพาะ รพ.สต.บ้านหนองสนม</label>
        </div>
        {!vhv && <div>กำลังโหลดทะเบียน อสม....</div>}
        {res && (
          <>
            <div className="flex flex-wrap gap-2">
              {['add', 'same', 'diff', 'fuzzy', 'bad', 'none'].map((k) => <span key={k} className={`rounded-full px-3 py-1 font-semibold ${St[k][1]}`}>{St[k][0]} {cnt(k)}</span>)}
            </div>
            <p className="text-xs text-slate-500">ในไฟล์ {res.total} ราย · ทะเบียน อสม. {vhv.length} ราย · ติ๊กไว้ให้เฉพาะ “เพิ่มเลขบัตร” (ที่ยังไม่มีเลข) ส่วน “เลขต่าง/ชื่อใกล้เคียง” ต้องติ๊กเองหลังตรวจสอบ</p>
            <div className="max-h-[50vh] overflow-auto rounded-xl border border-slate-200">
              <table className="w-full min-w-[640px]"><thead className="sticky top-0 bg-slate-50 text-left text-xs text-slate-600"><tr><th className="w-10 p-2" /><th className="p-2">ชื่อในทะเบียน</th><th className="p-2">ชื่อในไฟล์</th><th className="p-2">เลขในไฟล์</th><th className="p-2">เลขเดิม</th><th className="p-2">ผลจับคู่</th></tr></thead>
                <tbody>{res.items.filter((i) => i.status !== 'none').map((i) => (
                  <tr key={i.v.id} className="border-t border-slate-100"><td className="p-2"><input type="checkbox" disabled={i.status === 'same' || i.status === 'bad'} checked={!!sel[i.v.id]} onChange={(e) => setSel({ ...sel, [i.v.id]: e.target.checked })} /></td>
                    <td className="p-2">{i.v.namePrefix}{i.v.name} <span className="text-xs text-slate-400">หมู่ {i.v.moo || '-'}</span></td><td className="p-2">{i.x.prefix}{i.x.name}</td><td className="p-2 font-mono">{i.x.id}</td><td className="p-2 font-mono text-slate-500">{i.cur || '-'}</td><td className="p-2"><span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${St[i.status][1]}`}>{St[i.status][0]}</span></td></tr>
                ))}</tbody></table>
            </div>
            {(cnt('none') > 0 || res.unmatchedXl.length > 0) && (
              <details className="rounded-xl bg-slate-50 p-2"><summary className="cursor-pointer font-semibold">ไม่พบคู่ — ในทะเบียนไม่มีในไฟล์ {cnt('none')} ราย · ในไฟล์ไม่มีในทะเบียน {res.unmatchedXl.length} ราย</summary>
                <div className="mt-2 grid gap-3 sm:grid-cols-2"><div><b>ในทะเบียน แต่ไม่พบในไฟล์</b><ul className="ml-4 list-disc">{res.items.filter((i) => i.status === 'none').map((i) => <li key={i.v.id}>{i.v.namePrefix}{i.v.name}</li>)}</ul></div>
                  <div><b>ในไฟล์ แต่ไม่พบในทะเบียน</b><ul className="ml-4 list-disc">{res.unmatchedXl.map((x) => <li key={x.key}>{x.prefix}{x.name}</li>)}</ul></div></div></details>
            )}
          </>
        )}
      </div>
    </Modal>
  );
}
