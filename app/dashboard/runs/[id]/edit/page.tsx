"use client";

import React, { useState, useEffect, use } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/utils/supabase/client";
import {
  ArrowLeft,
  Activity,
  Calendar,
  Clock,
  FileText,
  Upload,
  Loader2,
  AlertCircle,
  TrendingUp,
} from "lucide-react";

interface EditRunProps {
  params: Promise<{ id: string }>;
}

export default function EditRunPage({ params }: EditRunProps) {
  const router = useRouter();
  const supabase = createClient();

  // แกะเอา ID ออกจาก Promise ของ Next.js 15
  const resolvedParams = use(params);
  const runId = resolvedParams.id;

  // Form States
  const [distance, setDistance] = useState("");
  const [hours, setHours] = useState("0");
  const [minutes, setMinutes] = useState("0");
  const [seconds, setSeconds] = useState("0");
  const [runDate, setRunDate] = useState("");
  const [description, setDescription] = useState("");
  const [existingImageUrl, setExistingImageUrl] = useState<string | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);

  // Status States
  const [initLoading, setInitLoading] = useState(true);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [calculatedPace, setCalculatedPace] = useState("0.00");

  // 1. ดึงข้อมูลบันทึกเดิมขึ้นมาจากตารางเมื่อหน้าจอโหลดขึ้นมาสำเร็จ
  useEffect(() => {
    async function fetchOriginalRun() {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user) {
          router.push("/login");
          return;
        }

        const { data: run, error } = await supabase
          .from("runs")
          .select("*")
          .eq("id", runId)
          .eq("user_id", user.id) // การตรวจสอบเพื่อความปลอดภัยขั้นสุด
          .single();

        if (error || !run) {
          throw new Error("ไม่สามารถดึงข้อมูลการวิ่งที่ต้องการได้");
        }

        // เซ็ตฟอร์มตามข้อมูลเดิม
        setDistance(run.distance.toString());

        // ถอดรหัสเวลาวินาทีกลับไปเป็น Hours / Minutes / Seconds
        const secs = run.duration;
        setHours(Math.floor(secs / 3600).toString());
        setMinutes(Math.floor((secs % 3600) / 60).toString());
        setSeconds((secs % 60).toString());

        setRunDate(new Date(run.run_date).toISOString().substring(0, 10));
        setDescription(run.description || "");
        setExistingImageUrl(run.image_url);
        if (run.image_url) {
          setImagePreview(run.image_url);
        }
      } catch (err) {
        if (err instanceof Error) {
          setErrorMessage(
            err.message || "เกิดข้อผิดพลาดที่ไม่คาดคิดระหว่างการประมวลผล",
          );
        }
      } finally {
        setInitLoading(false);
      }
    }

    fetchOriginalRun();
  }, [runId, supabase, router]);

  // 2. คำนวณ Pace ทุกครั้งที่เวลาเปลี่ยน
  //   useEffect(() => {
  //     const dist = parseFloat(distance);
  //     const totalSeconds = (parseInt(hours) * 3600) + (parseInt(minutes) * 60) + parseInt(seconds);

  //     if (dist > 0 && totalSeconds > 0) {
  //       const totalMinutes = totalSeconds / 60;
  //       setCalculatedPace((totalMinutes / dist).toFixed(2));
  //     } else {
  //       setCalculatedPace('0.00');
  //     }
  //   }, [distance, hours, minutes, seconds]);
  useEffect(() => {
    const dist = parseFloat(distance);
    const totalSeconds =
      parseInt(hours || "0") * 3600 +
      parseInt(minutes || "0") * 60 +
      parseInt(seconds || "0");

    // ผลักไปรันใน Event Loop รอบหน้า ป้องกันข้อผิดพลาด Synchronous State Update
    const timer = setTimeout(() => {
      if (!isNaN(dist) && dist > 0 && totalSeconds > 0) {
        const totalMinutes = totalSeconds / 60;
        setCalculatedPace((totalMinutes / dist).toFixed(2));
      } else {
        setCalculatedPace("0.00");
      }
    }, 0);

    // คืนค่า Cleanup Function เพื่อเคลียร์ Timer ป้องกัน Memory Leak
    return () => clearTimeout(timer);
  }, [distance, hours, minutes, seconds]);

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setImageFile(file);
      setImagePreview(URL.createObjectURL(file));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMessage(null);

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่อีกครั้ง");

      const dist = parseFloat(distance);
      const totalSeconds =
        parseInt(hours) * 3600 + parseInt(minutes) * 60 + parseInt(seconds);

      if (isNaN(dist) || dist <= 0)
        throw new Error("กรุณากรอกระยะทางในรูปแบบที่ถูกต้อง");
      if (totalSeconds <= 0)
        throw new Error("กรุณาระบุระยะเวลาการวิ่ง");

      let finalImageUrl = existingImageUrl;

      // เคส: ถ้ามีการอัปโหลดรูปภาพใบใหม่เข้ามาแทนที่
      if (imageFile) {
        // ลบรูปภาพใบเก่าออกจาก Storage Bucket ก่อนเพื่อไม่ให้เปลืองโควต้าพื้นที่คลาวด์
        if (existingImageUrl) {
          try {
            const urlParts = existingImageUrl.split(
              "/storage/v1/object/public/run-images/",
            );
            if (urlParts.length === 2) {
              await supabase.storage.from("run-images").remove([urlParts[1]]);
            }
          } catch (e) {
            console.warn("Could not clear legacy file asset");
          }
        }

        // อัปโหลดไฟล์ภาพชุดใหม่
        const fileExt = imageFile.name.split(".").pop();
        const filePath = `${user.id}/${Date.now()}.${fileExt}`;
        const { error: uploadError } = await supabase.storage
          .from("run-images")
          .upload(filePath, imageFile, { cacheControl: "3600", upsert: true });

        if (uploadError) throw uploadError;

        const { data: urlData } = supabase.storage
          .from("run-images")
          .getPublicUrl(filePath);
        finalImageUrl = urlData.publicUrl;
      }

      // 3. ทำการอัปเดตข้อมูลเก่าบน Supabase DB
      const { error: updateError } = await supabase
        .from("runs")
        .update({
          distance: dist,
          duration: totalSeconds,
          pace: parseFloat(calculatedPace),
          run_date: new Date(runDate).toISOString(),
          description: description || null,
          image_url: finalImageUrl,
        })
        .eq("id", runId)
        .eq("user_id", user.id); // บังคับ RLS layer เคร่งครัด

      if (updateError) throw updateError;

      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      if (err instanceof Error) {
        setErrorMessage(
          err.message || "เกิดข้อผิดพลาดที่ไม่คาดคิดระหว่างการประมวลผล",
        );
      }
      setLoading(false);
    }
  };

  if (initLoading) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center p-12 bg-slate-50 min-h-screen">
        <Loader2 className="h-8 w-8 text-blue-600 animate-spin mb-2" />
        <p className="text-sm font-medium text-slate-500">
          กำลังดึงข้อมูลการวิ่งจากเซิร์ฟเวอร์...
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-screen bg-slate-50">
      <header className="px-6 h-16 flex items-center bg-white border-b border-slate-200">
        <button
          onClick={() => router.push("/dashboard")}
          className="flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          ยกเลิกการแก้ไข
        </button>
      </header>

      <main className="flex-1 max-w-2xl w-full mx-auto p-4 sm:p-6 lg:p-8">
        <div className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200 shadow-sm space-y-6">
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              แก้ไขบันทึกการวิ่ง
            </h1>
            <p className="text-sm text-slate-500">
              ปรับปรุงรายละเอียดของบันทึกการวิ่งที่บันทึกไว้
            </p>
          </div>

          {errorMessage && (
            <div className="flex items-start gap-3 p-4 bg-red-50 text-red-700 text-sm rounded-xl border border-red-100">
              <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Distance Row */}
            <div className="space-y-1">
              <label
                className="text-xs font-semibold text-slate-600"
                htmlFor="distance"
              >
                ระยะทาง (กิโลเมตร)
              </label>
              <div className="relative">
                <Activity className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  id="distance"
                  type="number"
                  step="0.01"
                  required
                  placeholder="e.g. 10.00"
                  value={distance}
                  onChange={(e) => setDistance(e.target.value)}
                  className="w-full pl-10 pr-16 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-blue-500 transition-colors"
                  disabled={loading}
                />
                <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                  KM
                </span>
              </div>
            </div>

            {/* Time Selectors Row */}
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-600">
                ระยะเวลาที่ใช้
              </label>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <input
                    type="number"
                    min="0"
                    required
                    value={hours}
                    onChange={(e) => setHours(e.target.value)}
                    className="w-full px-3 py-2 text-center text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-blue-500 transition-colors"
                    disabled={loading}
                  />
                  <span className="block text-[10px] text-center font-bold text-slate-400 mt-1">
                    ชั่วโมง
                  </span>
                </div>
                <div>
                  <input
                    type="number"
                    min="0"
                    max="59"
                    required
                    value={minutes}
                    onChange={(e) => setMinutes(e.target.value)}
                    className="w-full px-3 py-2 text-center text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-blue-500 transition-colors"
                    disabled={loading}
                  />
                  <span className="block text-[10px] text-center font-bold text-slate-400 mt-1">
                    นาที
                  </span>
                </div>
                <div>
                  <input
                    type="number"
                    min="0"
                    max="59"
                    required
                    value={seconds}
                    onChange={(e) => setSeconds(e.target.value)}
                    className="w-full px-3 py-2 text-center text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-blue-500 transition-colors"
                    disabled={loading}
                  />
                  <span className="block text-[10px] text-center font-bold text-slate-400 mt-1">
                    วินาที
                  </span>
                </div>
              </div>
            </div>

            {/* Auto Pace Review Banner */}
            <div className="bg-slate-50 border border-slate-150 rounded-xl p-4 flex items-center justify-between">
              <div className="flex items-center gap-2 text-slate-600 text-xs font-semibold">
                <TrendingUp className="h-4 w-4 text-emerald-500" />
                <span>เพซที่คำนวณได้</span>
              </div>
              <p className="font-extrabold text-emerald-600 text-lg">
                {calculatedPace}{" "}
                <span className="text-xs font-bold text-slate-400">/KM</span>
              </p>
            </div>

            {/* Date Row */}
            <div className="space-y-1">
              <label
                className="text-xs font-semibold text-slate-600"
                htmlFor="runDate"
              >
                วันที่วิ่ง
              </label>
              <div className="relative">
                <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  id="runDate"
                  type="date"
                  required
                  value={runDate}
                  onChange={(e) => setRunDate(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-blue-500 transition-colors"
                  disabled={loading}
                />
              </div>
            </div>

            {/* Description Textarea */}
            <div className="space-y-1">
              <label
                className="text-xs font-semibold text-slate-600"
                htmlFor="description"
              >
                บันทึก / รายละเอียด (ไม่บังคับ)
              </label>
              <div className="relative">
                <FileText className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                <textarea
                  id="description"
                  rows={3}
                  placeholder="บันทึกเพิ่มเติม..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-blue-500 transition-colors resize-none"
                  disabled={loading}
                ></textarea>
              </div>
            </div>

            {/* File Upload Component */}
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-600">
                รูปเส้นทาง / แผนที่
              </label>
              <div className="border-2 border-dashed border-slate-200 rounded-xl p-4 text-center bg-slate-50 relative hover:bg-slate-100/50 transition-colors">
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageChange}
                  className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                  disabled={loading}
                />
                {imagePreview ? (
                  <div className="space-y-2">
                    <img
                      src={imagePreview}
                      alt="Preview"
                      className="max-h-40 mx-auto rounded-lg object-cover shadow-2xs border border-slate-200"
                    />
                    <p className="text-xs text-blue-600 font-semibold">
                      คลิกหรือลากเพื่อเปลี่ยนรูปภาพ
                    </p>
                  </div>
                ) : (
                  <div className="space-y-1 py-2">
                    <Upload className="h-6 w-6 text-slate-400 mx-auto" />
                    <p className="text-sm font-medium text-slate-700">
                      คลิกเพื่ออัปโหลดรูปภาพ
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => router.push("/dashboard")}
                disabled={loading}
                className="w-1/2 py-2.5 font-semibold text-sm border border-slate-200 hover:bg-slate-50 rounded-xl transition-colors text-slate-700 disabled:opacity-50 cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                disabled={loading}
                className="w-1/2 py-2.5 font-semibold text-sm text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition-colors flex items-center justify-center gap-2 shadow-sm disabled:opacity-50 cursor-pointer"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  "บันทึกการแก้ไข"
                )}
              </button>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
}
