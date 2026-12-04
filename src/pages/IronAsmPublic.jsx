// หน้า อสม. (ไม่ต้องล็อกอิน) — โครงการแก้ไขใสไม่ซีด: เปิดจาก QR รายหมู่บ้าน #/iron-asm?k=รหัส&v=หมู่ ส่งผ่าน Cloud Function เท่านั้น
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CheckCircle2, Loader2 } from 'lucide-react';
import Logo from '../components/Logo';
import { ORG_SHORT, ORG_UNDER } from '../config/brand';
import { ncdAsmInfo, ironAsmRoster, ironAsmSubmit } from '../lib/ncdPublic';
import VhvPicker from '../components/VhvPicker';
import LetterChips, { firstLetter } from '../components/LetterChips';
import { ageFromBirth, calcBmi } from '../lib/ncdScreen';
import IronFields, { IRON_EMPTY } from './iron/IronFields';

const KEY = 'ncdAsmName';
const getName = () => { try { return localStorage.getItem(KEY) || ''; } catch { return ''; } };
const putName = (v) => { try { localStorage.setItem(KEY, v); } catch { /* ไม่มี storage ก็ใช้งานต่อได้ */ } };
const norm = (t) => String(t || '').replace(/\s+/g, '').toLowerCase();

export default function IronAsmPublic() {
  const [sp] = useSearchParams(); const k = sp.get('k') || ''; const v = sp.get('v') || '';
  const [info, setInfo] = useState(null); const [roster, setRoster] = useState(null); const [err, setErr] = useState('');
  const [asm, setAsm] = useState(getName()); const [q, setQ] = useState(''); const [ltr, setLtr] = useState(''); const [pick, setPick] = useState(null);
  const [f, setF] = useState(IRON_EMPTY()); const [busy, setBusy] = useState(false); const [ferr, setFerr] = useState(''); const [last, setLast] = useState(''); const [count, setCount] = useState(0); const [doneIds, setDoneIds] = useState(new Set());
  useEffect(() => {
    if (!k || !v) { setErr('ไม่พบรหัสในลิงก์ กรุณาสแกน QR Code ใหม่'); return; }
    ncdAsmInfo({ k, v, kind: 'iron' }).then(setInfo).catch((e) => setErr(e.message));
    ironAsmRoster({ k, v }).then(setRoster).catch((e) => setErr(e.message));
  }, [k, v]);
  const list = useMemo(() => (roster?.people || []).filter((p) => !doneIds.has(p.id)).map((p) => ({ ...p, age: ageFromBirth(p.birth) })).filter((p) => p.age != null && p.age >= 13 && p.age <= 45), [roster, doneIds]);
  const shown = useMemo(() => { const nq = norm(q); return list.filter((p) => (!nq || norm(p.name).includes(nq)) && (!ltr || firstLetter(p.name) === ltr)).sort((a, b) => a.name.localeCompare(b.name, 'th')).slice(0, 80); }, [list, q, ltr]);
  const set = (key, val) => setF((p) => ({ ...p, [key]: val }));
  const vName = info?.villages?.find((x) => x.no === v)?.name || '';
  const submit = async () => {
    if (!(Number(f.weight) > 0 && Number(f.height) > 0 && Number(f.sbp1) > 0 && Number(f.dbp1) > 0)) { setFerr('กรอกน้ำหนัก ส่วนสูง และความดันโลหิต'); return; }
    setBusy(true); setFerr('');
    try { await ironAsmSubmit({ k, v, tid: pick.id, asmName: asm, rec: f, hp: '' }); setDoneIds((s) => new Set([...s, pick.id])); setLast(pick.name); setCount((c) => c + 1); setPick(null); setF(IRON_EMPTY()); window.scrollTo?.(0, 0); }
    catch (e) { setFerr(e.message || 'ส่งไม่สำเร็จ'); } finally { setBusy(false); }
  };
  return (
    <div className="mx-auto flex min-h-dvh max-w-xl flex-col bg-slate-50">
      <div className="bg-gradient-to-r from-pink-600 to-rose-500 px-4 py-5 text-center text-white">
        <div className="flex justify-center"><Logo size={64} /></div>
        <h1 className="mt-2 text-xl font-extrabold">🌸 โครงการ “สาวไทยแก้มแดง”</h1>
        <p className="text-sm opacity-90">ผู้หญิงไทยสุขภาพดี “ไร้ภาวะโลหิตจาง” 🩷</p>
        <p className="text-xs opacity-80">ยาเสริมธาตุเหล็ก-โฟลิก หญิง 13–45 ปี</p>
        <p className="mt-1 text-xs opacity-80">{ORG_SHORT} {ORG_UNDER}</p>
      </div>
      <div className="flex-1 space-y-4 p-4">
        {!info && !err && <div className="flex justify-center py-10 text-slate-500"><Loader2 className="h-6 w-6 animate-spin" /></div>}
        {err && <div className="rounded-2xl bg-red-50 p-4 text-sm text-red-700 ring-1 ring-red-200" role="alert">{err}</div>}
        {info && !err && (<>
          <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
            <VhvPicker names={roster?.vhv || []} value={asm} onChange={(x) => { setAsm(x); putName(x); }} label="ชื่อ-สกุล อสม. ผู้บันทึก" />
          </div>
          {last && <div className="flex items-center gap-2 rounded-2xl bg-emerald-50 p-4 text-sm text-emerald-800 ring-1 ring-emerald-200" role="status"><CheckCircle2 className="h-5 w-5 shrink-0" />บันทึกผลของ <b>{last}</b> แล้ว · ส่งแล้ว {count} ราย</div>}
          <div className="rounded-2xl bg-rose-50 p-3 text-center text-sm font-semibold text-rose-800 ring-1 ring-rose-200">หมู่ที่ {v} {vName}{roster?.asOf ? <span className="block text-xs font-normal opacity-80">รายชื่อ ณ {roster.asOf}</span> : null}</div>
          {!roster && <div className="flex justify-center py-6 text-slate-500"><Loader2 className="h-6 w-6 animate-spin" /></div>}
          {roster && asm.trim().length < 2 && <p className="text-center text-xs text-slate-500">กรอกชื่อ อสม. ก่อน เพื่อแสดงรายชื่อ</p>}
          {roster && asm.trim().length >= 2 && !pick && (
            <div className="space-y-3">
              <LetterChips names={list.map((p) => p.name)} value={ltr} onChange={setLtr} />
              <div className="relative"><input aria-label="ค้นหาชื่อ" className="input !h-12" placeholder="พิมพ์ชื่อหรือนามสกุล" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" /></div>
              <div className="text-xs text-slate-500">ยังไม่ได้รับยา {list.length} คน{list.length > shown.length ? ` (แสดง ${shown.length} คนแรก — พิมพ์ชื่อเพื่อกรอง)` : ''}</div>
              <ul className="space-y-2">
                {shown.map((p) => (<li key={p.id}><button type="button" onClick={() => { setPick(p); setFerr(''); }} className="flex min-h-16 w-full items-center gap-3 rounded-2xl bg-white p-3 text-left shadow-sm ring-1 ring-slate-200 active:bg-rose-50"><span className="min-w-0 flex-1"><span className="block truncate font-semibold">{p.name}</span><span className="block text-xs text-slate-500">อายุ {p.age} ปี · บ้านเลขที่ {p.hno || '-'} · {p.mask || 'ไม่มีเลขบัตร'}</span></span></button></li>))}
                {!shown.length && <li className="rounded-2xl bg-slate-100 p-4 text-center text-sm text-slate-500">{list.length ? 'ไม่พบรายชื่อตามเงื่อนไข' : 'ไม่มีรายชื่อที่ยังไม่ได้รับยา (หรือเจ้าหน้าที่ยังไม่ได้ส่งรายชื่อ)'}</li>}
              </ul>
            </div>)}
          {pick && (
            <div className="space-y-4">
              <div className="rounded-2xl bg-white p-3 text-sm shadow-sm ring-1 ring-slate-200"><b>{pick.name}</b> · อายุ {pick.age} ปี · บ้านเลขที่ {pick.hno || '-'}<button className="ml-2 text-rose-700 underline" onClick={() => setPick(null)}>เปลี่ยนคน</button></div>
              <IronFields f={f} set={set} showDrugs={false} bmi={calcBmi(f.weight, f.height)} />
              {ferr && <div role="alert" className="rounded-lg bg-red-50 p-2 text-sm text-red-700">{ferr}</div>}
              <button className="btn btn-primary !h-14 w-full !text-lg" onClick={submit} disabled={busy}>{busy ? 'กำลังส่ง…' : 'ส่งให้เจ้าหน้าที่ตรวจสอบ'}</button>
            </div>)}
          <p className="text-center text-xs text-slate-400">ข้อมูลส่งถึงเจ้าหน้าที่ รพ.สต. เพื่อตรวจสอบก่อนบันทึก ไม่แสดงข้อมูลของผู้อื่น</p>
        </>)}
      </div>
    </div>
  );
}
