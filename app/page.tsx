import Link from 'next/link';
import { Activity, ArrowRight, Trophy, Shield, Database } from 'lucide-react';

export default function LandingPage() {
  return (
    <div className="flex flex-col min-h-screen">
      <header className="px-6 lg:px-12 h-16 flex items-center justify-between border-b border-slate-200 bg-white">
        <div className="flex items-center gap-2 font-bold text-xl text-blue-600">
          <Activity className="h-6 w-6" />
          <span>RunnerTracker</span>
        </div>
        <nav className="flex gap-4">
          <Link href="/login" className="px-4 py-2 text-sm font-medium text-slate-700 hover:text-slate-900 transition-colors">
            เข้าสู่ระบบ
          </Link>
          <Link href="/register" className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors">
            เริ่มต้นใช้งาน
          </Link>
        </nav>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center bg-linear-to-b from-blue-50 to-white px-4 py-16 text-center">
        <div className="max-w-3xl space-y-6">
          <span className="px-3 py-1 text-xs font-semibold text-blue-700 bg-blue-100 rounded-full uppercase tracking-wider">
            พร้อมใช้งานจริง
          </span>
          <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight text-slate-900">
            บันทึกการวิ่ง พิชิตเป้าหมาย <span className="text-blue-600">ไร้ขีดจำกัด</span>
          </h1>
          <p className="text-2xl font-bold text-slate-600 max-w-xl mx-auto">
            มาวิ่งกันเถอะ แล้วร่างกายจะได้แข็งแรง 🏃‍♂️🏃‍♀️
          </p>
          <div className="flex justify-center gap-4 pt-4">
            <Link href="/register" className="flex items-center gap-2 px-6 py-3 font-semibold text-white bg-blue-600 rounded-xl hover:bg-blue-700 shadow-sm transition-all">
              เริ่มใช้งานฟรีวันนี้ <ArrowRight className="h-5 w-5" />
            </Link>
          </div>
        </div>


      </main>

      <footer className="py-6 border-t border-slate-200 bg-white text-center text-xs text-slate-400">
        &copy; 2026 RunnerTracker Systems. สงวนลิขสิทธิ์ พัฒนาบน Next.js 15
      </footer>
    </div>
  );
}