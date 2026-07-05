"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/utils/supabase/client";
import {
  Activity,
  Plus,
  Calendar,
  Clock,
  TrendingUp,
  LogOut,
  Edit,
  Trash2,
  Image as ImageIcon,
  Loader2,
} from "lucide-react";

// ฟังก์ชันแปลงวินาทีเป็นรูปแบบ HH:MM:SS หรือ MM:SS
function formatDuration(totalSeconds: number): string {
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;

  if (hrs > 0) {
    return `${hrs}:${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")} ชม.`;
  }
  return `${mins}:${secs.toString().padStart(2, "0")} นาที`;
}

export default function DashboardPage() {
  const router = useRouter();
  const supabase = createClient();

  // States สำหรับเก็บข้อมูล
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [profile, setProfile] = useState<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [runs, setRuns] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // ดึงข้อมูลจาก Supabase เมื่อหน้าจอโหลดขึ้นมา (Client-side Fetching)
  useEffect(() => {
    async function loadDashboardData() {
      try {
        // 1. ตรวจสอบ User Session
        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();
        if (authError || !user) {
          router.push("/login");
          return;
        }

        // 2. ดึงข้อมูล Profile
        const { data: profileData } = await supabase
          .from("profiles")
          .select("*")
          .eq("id", user.id)
          .single();
        setProfile(profileData);

        // 3. ดึงข้อมูลประวัติการวิ่ง
        const { data: runsData, error: runsError } = await supabase
          .from("runs")
          .select("*")
          .eq("user_id", user.id)
          .order("run_date", { ascending: false });

        if (runsError) throw runsError;
        setRuns(runsData || []);
      } catch (err) {
        if (err instanceof Error) {
          setError(
            err.message || "เกิดข้อผิดพลาดที่ไม่คาดคิดระหว่างการประมวลผล",
          );
        }
      } finally {
        setLoading(false);
      }
    }

    loadDashboardData();
  }, [supabase, router]);

  // ฟังก์ชันลบข้อมูล ทำงานฝั่ง Client ร่วมกับ confirm() ได้ทันทีในไฟล์เดียว
  const handleDelete = async (
    e: React.FormEvent<HTMLFormElement>,
    runId: string,
    imageUrl: string,
  ) => {
    e.preventDefault();

    if (!confirm("ยืนยันการลบบันทึกการวิ่งนี้หรือไม่?")) {
      return;
    }

    try {
      // 1. ลบรูปออกจาก Storage หากมีรูปภาพอยู่
      if (imageUrl) {
        const urlParts = imageUrl.split(
          "/storage/v1/object/public/run-images/",
        );
        if (urlParts.length === 2) {
          const filePath = urlParts[1];
          await supabase.storage.from("run-images").remove([filePath]);
        }
      }

      // 2. ลบแถวข้อมูลออกจาก Database
      const { error: deleteError } = await supabase
        .from("runs")
        .delete()
        .eq("id", runId);

      if (deleteError) throw deleteError;

      // 3. อัปเดต State บนหน้าจอเพื่อนำแถวข้อมูลที่ถูกลบออกทันที (ไม่ต้องรีโหลดหน้า)
      setRuns(runs.filter((run) => run.id !== runId));
    } catch (err) {
      // alert(`Delete failed: ${err.message}`);
      if (err instanceof Error) {
        setError(
          err.message || "An unexpected error occurred during processing.",
        );
      }
    }
  };

  const handleSignOut = async (e: React.FormEvent) => {
    e.preventDefault();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  };

  // แสดงผล Loading State ระหว่างดึงข้อมูลจาก Server
  if (loading) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center p-12 bg-slate-50 min-h-screen">
        <Loader2 className="h-8 w-8 text-blue-600 animate-spin mb-2" />
        <p className="text-sm font-medium text-slate-500">
          กำลังโหลดแดชบอร์ดการวิ่งของคุณ...
        </p>
      </div>
    );
  }

  // คำนวณสถิติภาพรวม
  const totalRuns = runs.length;
  const totalDistance = runs.reduce(
    (sum, run) => sum + Number(run.distance),
    0,
  );
  const totalDuration = runs.reduce((sum, run) => sum + run.duration, 0);
  const averagePace =
    totalDistance > 0
      ? runs.reduce((sum, run) => sum + Number(run.pace), 0) / totalRuns
      : 0;

  return (
    <div className="flex flex-col min-h-screen bg-slate-50">
      {/* Top Navbar */}
      <header className="px-6 h-16 flex items-center justify-between border-b border-slate-200 bg-white sticky top-0 z-10 shadow-xs">
        <div className="flex items-center gap-2 font-bold text-xl text-blue-600">
          <Activity className="h-6 w-6" />
          <span>RunnerDashboard</span>
        </div>
        <div className="flex items-center gap-4">
          <div className="text-right hidden sm:block">
            <p className="text-sm font-semibold text-slate-800">
              {profile?.full_name || "Runner"}
            </p>
            <p className="text-xs text-slate-400">{profile?.email}</p>
          </div>
          <form onSubmit={handleSignOut}>
            <button
              type="submit"
              className="flex items-center gap-2 px-3 py-1.5 text-sm font-medium text-slate-600 hover:text-red-600 border border-slate-200 rounded-xl hover:bg-red-50 transition-colors cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">ออกจากระบบ</span>
            </button>
          </form>
        </div>
      </header>

      {/* Main Workspace */}
      <main className="flex-1 max-w-6xl w-full mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
        {/* Welcome Block */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              ยินดีต้อนรับกลับมา, {profile?.full_name || "นักวิ่ง"}! 👋
            </h1>
            <p className="text-sm text-slate-500">
              พร้อมทำลายสถิติของตัวเองวันนี้หรือยัง?
            </p>
          </div>
          <Link
            href="/dashboard/runs/new"
            className="flex items-center justify-center gap-2 px-5 py-2.5 font-semibold text-sm text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-xs transition-colors shrink-0"
          >
            <Plus className="h-4 w-4" />
            บันทึกการวิ่งใหม่
          </Link>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-2">
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
              จำนวนครั้งที่วิ่ง
            </p>
            <p className="text-2xl sm:text-3xl font-extrabold text-slate-900">
              {totalRuns}
            </p>
          </div>
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-2">
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
              ระยะทางรวม
            </p>
            <p className="text-2xl sm:text-3xl font-extrabold text-blue-600">
              {totalDistance.toFixed(2)}{" "}
              <span className="text-sm font-bold text-slate-500">KM</span>
            </p>
          </div>
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-2">
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
              เวลารวม
            </p>
            <p className="text-2xl sm:text-3xl font-extrabold text-slate-900">
              {formatDuration(totalDuration)}
            </p>
          </div>
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-2">
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
              เพซเฉลี่ย
            </p>
            <p className="text-2xl sm:text-3xl font-extrabold text-emerald-600">
              {averagePace > 0 ? averagePace.toFixed(2) : "0.00"}{" "}
              <span className="text-sm font-bold text-slate-500">/KM</span>
            </p>
          </div>
        </div>

        {/* Runs History */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="font-bold text-lg text-slate-900">
              ประวัติการวิ่ง
            </h2>
          </div>

          {error && (
            <div className="p-6 text-center text-sm text-red-600 bg-red-50">
              {error}
            </div>
          )}

          {runs.length === 0 ? (
            <div className="p-12 text-center space-y-3">
              <div className="w-12 h-12 bg-slate-100 text-slate-400 rounded-full flex items-center justify-center mx-auto">
                <TrendingUp className="h-6 w-6" />
              </div>
              <h3 className="font-bold text-slate-700">ยังไม่มีบันทึกการวิ่ง</h3>
              <Link
                href="/dashboard/runs/new"
                className="inline-flex text-sm text-blue-600 font-semibold hover:underline"
              >
                บันทึกการวิ่งครั้งแรกของคุณ &rarr;
              </Link>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-500 uppercase">
                    <th className="px-6 py-3">วันที่และรายละเอียด</th>
                    <th className="px-6 py-3">ระยะทาง</th>
                    <th className="px-6 py-3">เวลา</th>
                    <th className="px-6 py-3">เพซ</th>
                    <th className="px-6 py-3 text-right">จัดการ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm text-slate-700">
                  {runs.map((run) => (
                    <tr
                      key={run.id}
                      className="hover:bg-slate-50/70 transition-colors"
                    >
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          {run.image_url ? (
                            <img
                              src={run.image_url}
                              alt="Run Route"
                              className="w-12 h-12 rounded-xl object-cover border border-slate-200 shrink-0"
                            />
                          ) : (
                            <div className="w-12 h-12 bg-slate-100 text-slate-400 rounded-xl flex items-center justify-center border border-slate-200 shrink-0">
                              <ImageIcon className="h-5 w-5" />
                            </div>
                          )}
                          <div>
                            <p className="font-semibold text-slate-900">
                              {new Date(run.run_date).toLocaleDateString(
                                "th-TH",
                                {
                                  month: "short",
                                  day: "numeric",
                                  year: "numeric",
                                },
                              )}
                            </p>
                            <p className="text-xs text-slate-400 max-w-xs truncate">
                              {run.description || "ไม่มีรายละเอียด"}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 font-bold text-slate-900">
                        {Number(run.distance).toFixed(2)} กม.
                      </td>
                      <td className="px-6 py-4 text-slate-500">
                        {formatDuration(run.duration)}
                      </td>
                      <td className="px-6 py-4 font-medium text-emerald-600">
                        {Number(run.pace).toFixed(2)} /กม.
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Link
                            href={`/dashboard/runs/${run.id}/edit`}
                            className="p-2 text-slate-400 hover:text-blue-600 border border-slate-200 rounded-xl hover:bg-white transition-colors"
                          >
                            <Edit className="h-4 w-4" />
                          </Link>
                          {/* ทำงานจบในไฟล์เดียว ไม่ต้องแยก Component */}
                          <form
                            onSubmit={(e) =>
                              handleDelete(e, run.id, run.image_url || "")
                            }
                          >
                            <button
                              type="submit"
                              className="p-2 text-slate-400 hover:text-red-600 border border-slate-200 rounded-xl hover:bg-white transition-colors cursor-pointer"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </form>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
