import { Navigate, useParams } from 'react-router-dom';
import MenuLink from '../components/MenuLink';
import { ArrowRight, ExternalLink } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { GROUPS } from '../config/menu';
import { canRead } from '../lib/roles';

// หน้ากลุ่มงาน: แสดงรายการงานทั้งหมดของกลุ่มเป็นการ์ดใหญ่ (เปิดจากเมนูซ้าย หรือกดหัวกลุ่มบนแดชบอร์ด)
export default function GroupPage() {
  const { key } = useParams();
  const { profile } = useAuth();
  const g = GROUPS.find((x) => x.key === key);
  if (!g) return <Navigate to="/" replace />;
  const items = g.items.filter((i) => !i.module || canRead(profile.role, i.module));
  return (
    <div className="mx-auto max-w-5xl p-4 lg:p-6">
      <div className={`mb-5 flex items-center gap-4 rounded-2xl bg-gradient-to-r ${g.tone} p-5 text-white shadow-md`}>
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/20 text-3xl">{g.emoji}</div>
        <div>
          <h1 className="text-xl font-bold">{g.title}</h1>
          <p className="text-sm text-white/80">{items.filter((i) => i.ready).length} งานที่ใช้ได้ · เลือกงานที่ต้องการ</p>
        </div>
      </div>
      {g.key === 'admin' && (
        <section className="mb-5 overflow-hidden rounded-3xl border-4 border-dashed border-pink-300 bg-gradient-to-br from-pink-50 via-rose-50 to-fuchsia-50 shadow-md">
          <div className="flex flex-wrap items-center gap-2 bg-gradient-to-r from-pink-400 to-rose-400 px-5 py-3 text-white">
            <span className="text-2xl">🎀</span>
            <h2 className="text-lg font-bold">ลิงก์สำคัญงานธุรการ</h2>
            <span className="text-xl">🌸</span>
            <span className="text-blink ml-auto rounded-full bg-white px-4 py-1.5 text-sm font-bold text-pink-600 shadow">⏰ อย่าลืมเช็คหนังสือทุกเช้า 08.30 น. นะคะ 💕</span>
          </div>
          <div className="space-y-3 p-4">
            <a href="https://www.sakonhealthconnect.com/#systems" target="_blank" rel="noreferrer"
              className="flex items-center gap-3 rounded-2xl border-2 border-pink-200 bg-white p-4 transition hover:-translate-y-0.5 hover:shadow-lg hover:shadow-pink-200">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-pink-300 to-rose-300 text-2xl">🏛️</span>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-bold text-pink-500">💗 ลิงก์ที่ 1</div>
                <div className="font-bold text-slate-800">เว็บกองสาธารณสุข องค์การบริหารส่วนจังหวัดสกลนคร</div>
                <div className="truncate text-xs text-slate-400">sakonhealthconnect.com</div>
              </div>
              <ExternalLink className="h-5 w-5 shrink-0 text-pink-400" />
            </a>
            <div className="flex items-center gap-2 sm:gap-3">
              <span className="arrow-nudge shrink-0 text-4xl sm:text-5xl" aria-hidden="true">👉</span>
              <a href="http://1.20.86.110/sakonpao/pg/login.php" target="_blank" rel="noreferrer"
                className="link-blink flex min-w-0 flex-1 items-center gap-3 rounded-2xl border-4 border-pink-400 bg-white p-4 transition hover:-translate-y-0.5 hover:shadow-xl hover:shadow-pink-200">
                <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-pink-400 to-fuchsia-400 text-3xl">💌</span>
                <div className="min-w-0 flex-1">
                  <div className="text-blink text-xs font-bold text-pink-600">🌷 ลิงก์ที่ 2 · เช็คทุกเช้า 08.30 น. ✨</div>
                  <div className="text-lg font-extrabold text-slate-800">ระบบงานธุรการสารบรรณอิเล็กทรอนิกส์</div>
                  <div className="truncate text-xs text-slate-400">1.20.86.110/sakonpao — เข้าสู่ระบบเพื่อตรวจหนังสือเข้าใหม่ 📬</div>
                </div>
                <ExternalLink className="h-6 w-6 shrink-0 text-pink-500" />
              </a>
            </div>
            <div className="text-center text-sm text-pink-400">🐰 วันนี้ก็ขอให้เป็นวันที่ดีนะคะ 🌼</div>
          </div>
        </section>
      )}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((i) => (
          <MenuLink key={i.key} item={i} className={`card group relative flex flex-col gap-2 p-5 transition hover:-translate-y-0.5 hover:shadow-lg ${i.ready ? '' : 'opacity-70'} ${i.manual ? 'sm:col-span-2 lg:col-span-3 !border-2 !border-dashed !border-sky-400 bg-gradient-to-r from-sky-50 via-white to-cyan-50' : ''}`}>
            <div className={`flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br ${i.tone || g.tone} text-white shadow-sm`}><i.icon className="h-6 w-6" /></div>
            <div className="font-bold text-slate-800">{i.manual && i.emoji && <span className="emoji-blink mr-1.5 text-xl">{i.emoji}</span>}{i.label}</div>
            {i.manual && <span className="absolute right-4 top-4 rounded-full bg-sky-600 px-3 py-1 text-xs font-bold text-white shadow">📖 คู่มือ</span>}
            {i.desc && <div className="text-sm text-slate-500">{i.desc}</div>}
            {!i.ready && <span className="w-fit rounded bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-700">เร็วๆ นี้</span>}
            <ArrowRight className="absolute bottom-4 right-4 h-5 w-5 text-slate-300 opacity-0 transition group-hover:translate-x-1 group-hover:opacity-100" />
          </MenuLink>
        ))}
      </div>
    </div>
  );
}
