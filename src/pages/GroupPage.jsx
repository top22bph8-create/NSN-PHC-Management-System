import { useEffect, useState } from 'react';
import { Navigate, useParams } from 'react-router-dom';
import MenuLink from '../components/MenuLink';
import { ArrowRight, ExternalLink } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { GROUPS } from '../config/menu';
import { canRead } from '../lib/roles';


// พาเลตต์การ์ดงานธุรการ: ไอคอน + ขอบการ์ด คนละสีในโทนหวาน ส่วนชื่อเรื่องใช้ฟ้าอ่อน (sky/cyan สลับกัน) (ชมพู/พีช/ม่วง/ฟิวเชีย) ให้ดูสดใสแต่เข้ากับกรอบชมพู
const PASTELS = [
  { ic: 'from-pink-400 to-rose-400', tx: 'text-sky-600', bd: 'hover:border-pink-300 hover:shadow-pink-100' },
  { ic: 'from-orange-300 to-rose-400', tx: 'text-cyan-600', bd: 'hover:border-orange-300 hover:shadow-orange-100' },
  { ic: 'from-fuchsia-400 to-purple-400', tx: 'text-sky-600', bd: 'hover:border-fuchsia-300 hover:shadow-fuchsia-100' },
  { ic: 'from-rose-400 to-red-400', tx: 'text-cyan-600', bd: 'hover:border-rose-300 hover:shadow-rose-100' },
  { ic: 'from-violet-400 to-purple-500', tx: 'text-sky-600', bd: 'hover:border-violet-300 hover:shadow-violet-100' },
  { ic: 'from-amber-300 to-orange-400', tx: 'text-cyan-600', bd: 'hover:border-amber-300 hover:shadow-amber-100' },
  { ic: 'from-pink-300 to-fuchsia-400', tx: 'text-sky-600', bd: 'hover:border-pink-300 hover:shadow-pink-100' },
  { ic: 'from-purple-300 to-pink-400', tx: 'text-cyan-600', bd: 'hover:border-purple-300 hover:shadow-purple-100' },
];

// คำอวยพรประจำวัน: เลือกตามจำนวนวันนับจากวันที่ 1 ม.ค. 2025 (เวลาไทย) → ทุกวันติดกันไม่ซ้ำกัน วนครบรอบทุก 45 วัน
const WISHES = [
  'ขอให้วันนี้เป็นวันที่ดีของทุกคนนะคะ', 'สุขภาพแข็งแรง ใจเบิกบาน ตลอดวันนี้', 'ขอให้ทำงานราบรื่น ไร้อุปสรรค', 'ยิ้มไว้ก่อน แล้วทุกอย่างจะดีเอง',
  'ขอให้มีแต่เรื่องดี ๆ เข้ามาในวันนี้', 'เหนื่อยก็พัก ท้อก็เติมใจ เป็นกำลังใจให้เสมอ', 'ขอให้วันนี้มีรอยยิ้มและเสียงหัวเราะ', 'ทุกก้าวเล็ก ๆ ของวันนี้ มีความหมายเสมอ',
  'ขอให้โชคดี มีความสุข สมหวังในทุกเรื่อง', 'ดื่มน้ำเยอะ ๆ พักสายตาบ้างนะคะ', 'ขอให้ทีม รพ.สต. ทำงานด้วยรอยยิ้มทั้งวัน', 'วันนี้เก่งมากแล้ว ขอบคุณที่ตั้งใจทำงานนะคะ',
  'ขอให้ได้รับแต่ความเมตตาและน้ำใจดี ๆ', 'ใจเย็น ๆ งานทุกอย่างผ่านไปได้ด้วยดี', 'ขอให้วันนี้เบาสบาย ไม่มีเรื่องกวนใจ', 'สู้ ๆ นะคะ ทุกความพยายามมีคนมองเห็น',
  'ขอให้อากาศดี ใจดี และสุขภาพดี', 'ทำงานหนักแล้ว อย่าลืมกินข้าวให้ตรงเวลานะคะ', 'ขอให้มีความสุขเล็ก ๆ ซ่อนอยู่ในทุกช่วงเวลา', 'วันนี้ขอให้เจอแต่คนใจดีรอบตัว',
  'ขอให้งานเสร็จไว ได้กลับบ้านไปพักผ่อนสบาย ๆ', 'รอยยิ้มของคุณ ทำให้คนรอบข้างมีกำลังใจ', 'ขอให้ทุกเช้าเป็นเช้าที่สดใสและอบอุ่น', 'ขอให้เรื่องยากกลายเป็นเรื่องง่ายในวันนี้',
  'ดูแลตัวเองดี ๆ นะคะ เพราะคุณสำคัญเสมอ', 'ขอให้วันนี้เต็มไปด้วยพลังบวก', 'ขอให้ความสำเร็จเล็ก ๆ มาทักทายคุณวันนี้', 'หัวใจพองโต ใจฟูตลอดวันนะคะ',
  'ขอให้สิ่งดี ๆ ตามมาไม่หยุดหย่อน', 'พักหายใจลึก ๆ สักนิด แล้วไปต่อด้วยกันนะคะ', 'ขอให้ทุกคนปลอดภัย แข็งแรง และมีความสุข', 'ขอบคุณที่ดูแลสุขภาพชาวหนองสนมด้วยหัวใจ',
  'ขอให้วันนี้มีเรื่องน่ายินดีรออยู่', 'ความตั้งใจดีของคุณ ไม่เคยสูญเปล่า', 'ขอให้ใจสงบ สมองปลอดโปร่ง ทำงานได้คล่อง', 'ขอให้เป็นวันที่ทุกอย่างลงตัวพอดี',
  'ยิ้มรับวันใหม่ด้วยกันนะคะ', 'ขอให้ได้หัวเราะกับเพื่อนร่วมงานสักครั้งในวันนี้', 'ขอให้มีความอบอุ่นในใจทุกช่วงเวลา', 'วันนี้ขอให้เป็นวันที่น่าจดจำในแบบดี ๆ',
  'ขอให้ได้พักผ่อนเพียงพอและตื่นมาสดชื่น', 'ขอให้ทุกความตั้งใจเป็นจริงนะคะ', 'เป็นกำลังใจให้เสมอ ไม่ว่าจะเหนื่อยแค่ไหน', 'ขอให้พรดี ๆ ทั้งหมดมารวมกันในวันนี้ 💖', 'ขอให้ทุกวันเป็นวันที่ดีกว่าเมื่อวานนิดหนึ่งนะคะ',
];
const todayWish = () => {
  const bkk = new Date(Date.now() + 7 * 3600 * 1000);
  const days = Math.floor((Date.UTC(bkk.getUTCFullYear(), bkk.getUTCMonth(), bkk.getUTCDate()) - Date.UTC(2025, 0, 1)) / 86400000);
  return WISHES[((days % WISHES.length) + WISHES.length) % WISHES.length];
};

// นาฬิกาดิจิทัล (เวลาไทย) + วันที่แบบไทย
const TH_DAYS = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์'];
const TH_MONTHS = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
function DigitalClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(t); }, []);
  const p = (n) => String(n).padStart(2, '0');
  return (
    <div className="ml-auto shrink-0 rounded-2xl bg-white/25 px-4 py-2 text-center text-white shadow-inner">
      <div className="font-mono text-2xl font-bold leading-none tracking-widest tabular-nums sm:text-3xl">{p(now.getHours())}<span className="text-blink">:</span>{p(now.getMinutes())}<span className="ml-1 text-base opacity-80 sm:text-lg">{p(now.getSeconds())}</span></div>
      <div className="mt-1 text-[11px] opacity-90 sm:text-xs">วัน{TH_DAYS[now.getDay()]}ที่ {now.getDate()} {TH_MONTHS[now.getMonth()]} {now.getFullYear() + 543}</div>
    </div>
  );
}

// หน้ากลุ่มงาน: แสดงรายการงานทั้งหมดของกลุ่มเป็นการ์ดใหญ่ (เปิดจากเมนูซ้าย หรือกดหัวกลุ่มบนแดชบอร์ด)
export default function GroupPage() {
  const { key } = useParams();
  const { profile } = useAuth();
  const g = GROUPS.find((x) => x.key === key);
  if (!g) return <Navigate to="/" replace />;
  const items = g.items.filter((i) => !i.module || canRead(profile.role, i.module));
  return (
    <div className="mx-auto max-w-5xl p-4 lg:p-6">
      <div className={`mb-4 flex items-center gap-4 rounded-2xl bg-gradient-to-r ${g.key === 'admin' ? 'from-pink-400 to-rose-400' : g.tone} p-4 text-white shadow-md`}>
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/25 text-3xl">{g.emoji}</div>
        <div>
          <h1 className="text-xl font-bold">{g.title}</h1>
          <p className="text-sm text-white/90">{items.filter((i) => i.ready).length} งานที่ใช้ได้ · เลือกงานที่ต้องการ</p>
        </div>
        <DigitalClock />
      </div>
      {g.key === 'admin' && (
        <section className="mb-4 overflow-hidden rounded-2xl border-2 border-dashed border-pink-300 bg-gradient-to-br from-pink-50 to-rose-50 shadow-sm">
          <div className="flex flex-wrap items-center gap-2 bg-gradient-to-r from-pink-400 to-rose-400 px-4 py-2 text-white">
            <span className="text-lg">🎀</span>
            <h2 className="text-sm font-bold sm:text-base">ลิงก์สำคัญงานธุรการ</h2>
            <span className="text-blink ml-auto rounded-full bg-white px-3 py-1 text-xs font-bold text-pink-600 shadow sm:text-sm">⏰ เช็คหนังสือทุกเช้า 08.30 น. นะคะ 💕</span>
          </div>
          <div className="space-y-2.5 p-3">
            <div className="flex flex-col gap-2 md:flex-row md:items-stretch">
              <a href="https://www.sakonhealthconnect.com/#systems" target="_blank" rel="noreferrer"
                className="flex items-center gap-3 rounded-xl border-2 border-pink-200 bg-white p-3 transition hover:-translate-y-0.5 hover:shadow-md hover:shadow-pink-200 md:flex-1">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-pink-300 to-rose-300 text-xl">🏛️</span>
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] font-bold text-pink-500">💗 ลิงก์ที่ 1</div>
                  <div className="text-sm font-bold leading-snug text-slate-800">เว็บกองสาธารณสุข อบจ.สกลนคร</div>
                  <div className="truncate text-[11px] text-slate-400">sakonhealthconnect.com</div>
                </div>
                <ExternalLink className="h-4 w-4 shrink-0 text-pink-400" />
              </a>
              <div className="flex items-center gap-1.5 md:flex-1">
                <span className="arrow-nudge shrink-0 text-3xl" aria-hidden="true">👉</span>
                <a href="http://1.20.86.110/sakonpao/pg/login.php" target="_blank" rel="noreferrer"
                  className="link-blink flex min-w-0 flex-1 items-center gap-3 rounded-xl border-[3px] border-pink-400 bg-white p-3 transition hover:-translate-y-0.5 hover:shadow-lg hover:shadow-pink-200">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-pink-400 to-rose-400 text-xl">💌</span>
                  <div className="min-w-0 flex-1">
                    <div className="text-blink text-[11px] font-bold text-pink-600">🌷 ลิงก์ที่ 2 · เช็คทุกเช้า 08.30 น.</div>
                    <div className="text-sm font-extrabold leading-snug text-slate-800">ระบบงานธุรการสารบรรณอิเล็กทรอนิกส์</div>
                    <div className="truncate text-[11px] text-slate-400">1.20.86.110/sakonpao 📬</div>
                  </div>
                  <ExternalLink className="h-4 w-4 shrink-0 text-pink-500" />
                </a>
              </div>
            </div>
            <div className="overflow-hidden whitespace-nowrap rounded-full bg-white/80 py-1.5 text-sm font-medium text-pink-500 ring-1 ring-pink-200" title="คำอวยพรประจำวัน">
              <span className="marquee-run">🌸 {todayWish()} 🌸 &nbsp;&nbsp;&nbsp; 🐰 สวัสดีตอนเช้านะคะ 🌼 {todayWish()} 💖</span>
            </div>
          </div>
        </section>
      )}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((i, idx) => {
          const pc = g.key === 'admin' ? PASTELS[idx % PASTELS.length] : null;
          return (
          <MenuLink key={i.key} item={i} className={`card group ${pc ? pc.bd : ''} relative flex flex-col gap-2 p-5 transition hover:-translate-y-0.5 hover:shadow-lg ${i.ready ? '' : 'opacity-70'} ${i.manual ? 'sm:col-span-2 lg:col-span-3 !border-2 !border-dashed !border-sky-400 bg-gradient-to-r from-sky-50 via-white to-cyan-50' : ''} ${i.special ? 'special-blink sm:col-span-2 lg:col-span-3 !border-4 !border-rose-500 bg-gradient-to-r from-rose-50 via-white to-orange-50' : ''}`}>
            <div className={`flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br ${pc ? pc.ic : (i.tone || g.tone)} text-white shadow-sm`}><i.icon className="h-6 w-6" /></div>
            <div className={`font-bold ${pc ? pc.tx : 'text-slate-800'}`}>{(i.manual || i.special) && i.emoji && <span className="emoji-blink mr-1.5 text-xl">{i.emoji}</span>}{i.label}</div>
            {i.special && <span className="text-blink absolute right-4 top-4 rounded-full bg-rose-600 px-3 py-1 text-xs font-bold text-white shadow">⭐ เมนูพิเศษ · ทำทุกวัน</span>}
            {i.manual && <span className="absolute right-4 top-4 rounded-full bg-sky-600 px-3 py-1 text-xs font-bold text-white shadow">📖 คู่มือ</span>}
            {i.desc && <div className="text-sm text-slate-500">{i.desc}</div>}
            {!i.ready && <span className="w-fit rounded bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-700">เร็วๆ นี้</span>}
            <ArrowRight className="absolute bottom-4 right-4 h-5 w-5 text-slate-300 opacity-0 transition group-hover:translate-x-1 group-hover:opacity-100" />
          </MenuLink>
          );
        })}
      </div>
    </div>
  );
}
