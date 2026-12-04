// คิวขอเปิดสิทธิ์การรับบริการ (Authen) — อสม./เจ้าหน้าที่ติ๊ก "ขอเปิดสิทธิ์" ตอนบันทึกผลคัดกรอง แล้วรายการมาที่นี่
// ระบบนี้ "ไม่ติดต่อ QM smart/สปสช. เอง" เจ้าหน้าที่ รพ.สต. ล็อกอิน QM smart ด้วยบัญชีตัวเอง ตรวจตัวตนผู้รับบริการ แล้วกดเปิดสิทธิ์เอง จากนั้นกลับมากด "เปิดสิทธิ์แล้ว"
import { useMemo, useState } from 'react';
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { BadgeCheck, Copy, XCircle } from 'lucide-react';
import { db } from '../../firebase';
import { useAuth } from '../../context/AuthContext';
import { writeAudit } from '../../lib/audit';
import { fmtDate } from '../../lib/thai';
import { Modal } from '../../components/ui';
import SyncNowButton from '../../components/SyncNowButton';

const fmtCid = (c) => String(c || '').replace(/^(\d)(\d{4})(\d{5})(\d{2})(\d)$/, '$1-$2-$3-$4-$5');
const toD = (t) => (t?.toDate ? t.toDate() : t?.seconds ? new Date(t.seconds * 1000) : null);
const tm = (t) => { const d = toD(t); return d ? d.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }) + ' น.' : ''; };
const ST = { requested: ['รอเปิดสิทธิ์', 'bg-amber-100 text-amber-800'], opened: ['เปิดสิทธิ์แล้ว', 'bg-emerald-100 text-emerald-800'], cancelled: ['ยกเลิก', 'bg-slate-200 text-slate-700'] };

export default function AuthenQueue({ rows, onClose }) {
  const { profile } = useAuth();
  const [tab, setTab] = useState('requested'); const [msg, setMsg] = useState(''); const [busy, setBusy] = useState('');
  const all = useMemo(() => (rows || []).filter((r) => r.authen?.status), [rows]);
  const cnt = useMemo(() => ({ requested: all.filter((r) => r.authen.status === 'requested').length, opened: all.filter((r) => r.authen.status === 'opened').length, cancelled: all.filter((r) => r.authen.status === 'cancelled').length }), [all]);
  const list = useMemo(() => all.filter((r) => r.authen.status === tab).sort((a, b) => String(b.screenDate).localeCompare(String(a.screenDate)) || String(a.name).localeCompare(String(b.name), 'th')), [all, tab]);
  const todayStr = new Date().toDateString();
  const autoToday = useMemo(() => all.filter((r) => r.authen.status === 'opened' && r.authen.auto && toD(r.authen.doneAt)?.toDateString() === todayStr).sort((a, b) => (toD(a.authen.doneAt) || 0) - (toD(b.authen.doneAt) || 0)), [all, todayStr]);
  const failed = useMemo(() => all.filter((r) => r.authen.status === 'requested' && r.authen.qmError), [all]);
  const reportText = () => `รายงานเปิดสิทธิ์ผ่าน QM วันนี้ (${autoToday.length} ราย)\n` + autoToday.map((r, i) => `${i + 1}. ${r.name} ม.${r.villageNo || '-'} ${fmtCid(r.cid)} ${tm(r.authen.doneAt)}`).join('\n');
  const who = profile?.name || profile?.email || '';
  const copy = async (t, label) => { try { await navigator.clipboard.writeText(String(t)); setMsg(`คัดลอก${label}แล้ว`); } catch { setMsg('คัดลอกไม่ได้ — เลือกข้อความแล้วคัดลอกเอง'); } };
  const mark = async (r, status) => {
    setBusy(r.id);
    try {
      await updateDoc(doc(db, 'ncdScreenings', r.id), { 'authen.status': status, 'authen.doneBy': who, 'authen.doneAt': serverTimestamp() });
      await writeAudit({ action: 'update', module: 'ncd-screening', docId: r.id, label: `Authen ${status === 'opened' ? 'เปิดสิทธิ์แล้ว' : 'ยกเลิก'}: ${r.name}` });
    } catch (e) { setMsg(e.message || 'บันทึกไม่สำเร็จ'); } finally { setBusy(''); }
  };
  return (
    <Modal title="คิวขอเปิดสิทธิ์การรับบริการ (Authen)" onClose={onClose} footer={<button className="btn btn-outline" onClick={onClose}>ปิด</button>}>
      <div className="space-y-3 text-sm">
        <p className="rounded-xl bg-sky-50 p-3 text-xs text-sky-900 ring-1 ring-sky-200">กดปุ่มสีเขียวด้านล่างให้เครื่อง JHCIS เปิดสิทธิ์ Authen ผ่าน QM smart ให้อัตโนมัติ ผลจะขึ้นใน “รายงานวันนี้” จากนั้นนำเข้า JHCIS และปิดสิทธิ์ต่อ ถ้าทำที่ QM smart เองให้กด “เปิดสิทธิ์เองแล้ว”</p>
        {cnt.requested > 0 && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3">
            <SyncNowButton kinds={['authenqm']} label={`ให้เครื่อง JHCIS เปิดสิทธิ์ผ่าน QM smart (${cnt.requested} รายการ)`} doneText="เปิดสิทธิ์ผ่าน QM ล่าสุด" />
            <p className="mt-1 text-xs text-slate-600">เครื่อง JHCIS จะเปิด QM smart (บัญชีที่เจ้าหน้าที่ล็อกอินไว้ ระบบนี้ไม่เก็บรหัสผ่าน) ใส่เลขบัตรทีละราย กดค้นหา และกด “เปิดสิทธิ์ Authen” ครั้งเดียวต่อราย แล้วบันทึกผลกลับในคิวนี้ (ไม่ต้องกรอกเลขรหัส) ราย/ช่องที่ไม่มีเบอร์โทรจะถูกข้ามให้ดำเนินการเอง</p>
          </div>
        )}
        <div className="rounded-xl border border-sky-200 bg-white p-3">
          <div className="flex flex-wrap items-center gap-2"><b className="text-sky-900">รายงานวันนี้: เปิดสิทธิ์ผ่าน QM แล้ว {autoToday.length} ราย</b>{!!autoToday.length && <button type="button" className="btn btn-outline !px-2 !py-1 text-xs" onClick={() => copy(reportText(), 'รายงาน')}><Copy className="h-3 w-3" /> คัดลอกรายชื่อ</button>}</div>
          {autoToday.length ? <ol className="mt-2 list-decimal space-y-0.5 pl-5 text-xs text-slate-700">{autoToday.map((r) => <li key={r.id}><b>{r.name}</b> ม.{r.villageNo || '-'} · <span className="font-mono">{fmtCid(r.cid)}</span> · {tm(r.authen.doneAt)}</li>)}</ol> : <p className="mt-1 text-xs text-slate-500">ยังไม่มีรายการที่เปิดสิทธิ์อัตโนมัติวันนี้</p>}
          {!!autoToday.length && <p className="mt-2 text-xs text-emerald-800">รายชื่อเหล่านี้เปิดสิทธิ์แล้ว → ไปกด “นำเข้า JHCIS” แล้วปิดสิทธิ์ (EndPoint) ต่อได้</p>}
          {!!failed.length && <div className="mt-2 rounded-lg bg-red-50 p-2 text-xs text-red-700"><b>ไม่สำเร็จ/ถูกข้าม {failed.length} ราย (ต้องทำเอง):</b><ul className="mt-1 list-disc pl-4">{failed.map((r) => <li key={r.id}>{r.name} — {r.authen.qmError}</li>)}</ul></div>}
        </div>
        <div role="tablist" className="inline-flex rounded-xl bg-slate-100 p-1">
          {['requested', 'opened', 'cancelled'].map((k) => <button key={k} role="tab" aria-selected={tab === k} type="button" onClick={() => setTab(k)} className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${tab === k ? 'bg-white text-rose-700 shadow' : 'text-slate-600'}`}>{ST[k][0]} ({cnt[k]})</button>)}
        </div>
        {!list.length && <div className="rounded-xl bg-slate-100 p-4 text-center text-slate-500">ไม่มีรายการ</div>}
        <ul className="space-y-2">
          {list.map((r) => (
            <li key={r.id} className="rounded-xl border p-3">
              <div className="flex flex-wrap items-center gap-2"><b>{r.name}</b><span className={`rounded-full px-2 py-0.5 text-xs ${ST[r.authen.status][1]}`}>{ST[r.authen.status][0]}</span></div>
              <div className="text-xs text-slate-600">ม.{r.villageNo || '-'} · รับบริการ {fmtDate(r.screenDate)} · ขอโดย {r.authen.requestedBy || r.screenedBy || '-'}{r.authen.doneBy ? ` · ดำเนินการโดย ${r.authen.doneBy}` : ''}</div>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <button type="button" className="btn btn-outline !px-2 !py-1 font-mono text-xs" onClick={() => copy(r.cid, 'เลขบัตร')}><Copy className="h-3 w-3" /> {fmtCid(r.cid) || 'ไม่มีเลขบัตร'}</button>
                <button type="button" className="btn btn-outline !px-2 !py-1 font-mono text-xs" onClick={() => copy(String(r.authen.phone || r.phone || '').replace(/\D/g, ''), 'เบอร์โทร')}><Copy className="h-3 w-3" /> {r.authen.phone || r.phone || 'ไม่มีเบอร์'}</button>
                {r.authen.status === 'opened' && r.authen.auto && <span className="rounded bg-emerald-50 px-2 py-1 text-xs text-emerald-800">เปิดผ่าน QM อัตโนมัติ {tm(r.authen.doneAt)}</span>}
                {r.authen.status === 'requested' && r.authen.qmError && <span className="rounded bg-red-50 px-2 py-1 text-xs text-red-700">QM: {r.authen.qmError}</span>}
                {r.authen.status === 'requested' && <>
                  <button type="button" disabled={busy === r.id} className="btn btn-primary !py-1 text-xs" onClick={() => mark(r, 'opened')}><BadgeCheck className="h-4 w-4" /> เปิดสิทธิ์เองแล้ว</button>
                  <button type="button" disabled={busy === r.id} className="btn btn-outline !py-1 text-xs text-red-600" onClick={() => mark(r, 'cancelled')}><XCircle className="h-4 w-4" /> ยกเลิกคำขอ</button>
                </>}
              </div>
            </li>
          ))}
        </ul>
        {msg && <div className="text-xs text-slate-600" role="status">{msg}</div>}
      </div>
    </Modal>
  );
}
