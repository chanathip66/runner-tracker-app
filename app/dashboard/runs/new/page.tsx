"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/utils/supabase/client";
import {
  ArrowLeft,
  Activity,
  Calendar,
  FileText,
  Upload,
  Loader2,
  AlertCircle,
  TrendingUp,
  X,
} from "lucide-react";

// วันที่วันนี้ (รูปแบบ YYYY-MM-DD) ใช้จำกัดไม่ให้เลือกวันในอนาคต
const TODAY = new Date().toISOString().substring(0, 10);

export default function NewRunPage() {
  const router = useRouter();
  const supabase = createClient();

  // Form States
  const [distance, setDistance] = useState("");
  const [hours, setHours] = useState("0");
  const [minutes, setMinutes] = useState("0");
  const [seconds, setSeconds] = useState("0");
  const [runDate, setRunDate] = useState(TODAY);
  const [description, setDescription] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);

  // Status States
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [calculatedPace, setCalculatedPace] = useState("0.00");

  // ทำการคำนวณ Pace อัตโนมัติเมื่อ Distance หรือ Duration เปลี่ยนแปลงเพื่อส่งมอบ UX ที่ดีที่สุด
  //   useEffect(() => {
  //     const dist = parseFloat(distance);
  //     const totalSeconds = (parseInt(hours) * 3600) + (parseInt(minutes) * 60) + parseInt(seconds);

  //     if (dist > 0 && totalSeconds > 0) {
  //       const totalMinutes = totalSeconds / 60;
  //       const paceValue = totalMinutes / dist;
  //       // eslint-disable-next-line react-hooks/set-state-in-effect
  //       setCalculatedPace(paceValue.toFixed(2));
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

  // ลบรูปที่เลือกไว้ออก (คืนค่ากลับเป็นยังไม่ได้เลือก)
  const handleRemoveImage = () => {
    setImageFile(null);
    setImagePreview(null);
  };

  // เลือกข้อความทั้งหมดเมื่อคลิกช่องเวลา จะได้พิมพ์ทับเลข 0 ได้เลย
  const handleFocusSelect = (e: React.FocusEvent<HTMLInputElement>) => {
    e.target.select();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMessage(null);

    try {
      // 1. ตรวจสอบสิทธิ์ผู้ใช้ปัจจุบัน
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("กรุณาเข้าสู่ระบบ เซสชันหมดอายุแล้ว");

      const dist = parseFloat(distance);
      const totalSeconds =
        parseInt(hours) * 3600 + parseInt(minutes) * 60 + parseInt(seconds);

      if (isNaN(dist) || dist <= 0)
        throw new Error(
          "กรุณากรอกระยะทางการวิ่งที่ถูกต้อง (มากกว่า 0)",
        );
      if (totalSeconds <= 0)
        throw new Error("กรุณากรอกระยะเวลาการวิ่งที่ถูกต้อง");

      let publicImageUrl = null;

      // 2. ถ้าผู้ใช้อัปโหลดรูปภาพ ให้ส่งรูปไปยัง Supabase Storage
      if (imageFile) {
        const fileExt = imageFile.name.split(".").pop();
        // จัดโครงสร้างโฟลเดอร์ตาม User ID เพื่อให้ตรงตามเงื่อนไขความปลอดภัยของ RLS Security Policy
        const filePath = `${user.id}/${Date.now()}.${fileExt}`;

        const { error: uploadError } = await supabase.storage
          .from("run-images")
          .upload(filePath, imageFile, { cacheControl: "3600", upsert: true });

        if (uploadError)
          throw new Error(`อัปโหลดรูปภาพไม่สำเร็จ: ${uploadError.message}`);

        // สร้าง Public URL เพื่อลิ้งก์นำไปเซฟใน Database
        const { data: urlData } = supabase.storage
          .from("run-images")
          .getPublicUrl(filePath);

        publicImageUrl = urlData.publicUrl;
      }

      // 3. บันทึกแถวข้อมูลลงในตาราง Runs ของตนเอง
      const { error: dbError } = await supabase.from("runs").insert({
        user_id: user.id,
        distance: dist,
        duration: totalSeconds,
        pace: parseFloat(calculatedPace),
        run_date: new Date(runDate).toISOString(),
        description: description || null,
        image_url: publicImageUrl,
      });

      if (dbError) throw new Error(`เกิดข้อผิดพลาดกับฐานข้อมูล: ${dbError.message}`);

      // ย้ายหน้าจอกลับไปยังหน้า Dashboard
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

  return (
    <div className="flex flex-col min-h-screen bg-slate-50">
      <header className="px-6 h-16 flex items-center bg-white border-b border-slate-200">
        <button
          onClick={() => router.push("/dashboard")}
          className="flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          กลับไปแดชบอร์ด
        </button>
      </header>

      <main className="flex-1 max-w-2xl w-full mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            บันทึกการวิ่งของคุณ
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            กรอกระยะทางและเวลา ระบบจะคำนวณเพซให้อัตโนมัติ
          </p>
        </div>

        {errorMessage && (
          <div className="flex items-start gap-3 p-4 bg-red-50 text-red-700 text-sm rounded-xl border border-red-100">
            <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
            <span>{errorMessage}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* ── การ์ด 1: ข้อมูลการวิ่ง (จำเป็นต้องกรอก) ── */}
          <section className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-5">
            <h2 className="text-sm font-bold text-slate-800">ข้อมูลการวิ่ง</h2>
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
                  min="0"
                  inputMode="decimal"
                  required
                  placeholder="เช่น 5.25"
                  value={distance}
                  onChange={(e) => setDistance(e.target.value)}
                  onFocus={handleFocusSelect}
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
                <div className="relative">
                  <input
                    type="number"
                    min="0"
                    inputMode="numeric"
                    required
                    value={hours}
                    onChange={(e) => setHours(e.target.value)}
                    onFocus={handleFocusSelect}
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
                    inputMode="numeric"
                    required
                    value={minutes}
                    onChange={(e) => setMinutes(e.target.value)}
                    onFocus={handleFocusSelect}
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
                    inputMode="numeric"
                    required
                    value={seconds}
                    onChange={(e) => setSeconds(e.target.value)}
                    onFocus={handleFocusSelect}
                    className="w-full px-3 py-2 text-center text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-blue-500 transition-colors"
                    disabled={loading}
                  />
                  <span className="block text-[10px] text-center font-bold text-slate-400 mt-1">
                    วินาที
                  </span>
                </div>
              </div>
            </div>

            {/* Auto Pace Result Preview Banner */}
            <div className="bg-emerald-50 border border-emerald-100 rounded-xl p-4 flex items-center justify-between">
              <div className="flex items-center gap-2 text-emerald-700 text-xs font-semibold">
                <TrendingUp className="h-4 w-4 text-emerald-500" />
                <span>เพซที่คำนวณให้อัตโนมัติ</span>
              </div>
              <p className="font-extrabold text-emerald-600 text-xl">
                {calculatedPace}{" "}
                <span className="text-xs font-bold text-emerald-400">นาที/กม.</span>
              </p>
            </div>
          </section>

          {/* ── การ์ด 2: รายละเอียดเพิ่มเติม (ไม่บังคับ) ── */}
          <section className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-5">
            <h2 className="text-sm font-bold text-slate-800">
              รายละเอียดเพิ่มเติม{" "}
              <span className="font-normal text-slate-400">(ไม่บังคับ)</span>
            </h2>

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
                  max={TODAY}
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
                บันทึก / รายละเอียด
              </label>
              <div className="relative">
                <FileText className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                <textarea
                  id="description"
                  rows={3}
                  placeholder="รู้สึกอย่างไรบ้าง? สภาพอากาศ? เส้นทางที่วิ่ง..."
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
                    {/* ปุ่มลบรูป อยู่เหนือ input file (z-10) เพื่อให้กดลบได้โดยไม่เปิดหน้าต่างเลือกไฟล์ */}
                    <button
                      type="button"
                      onClick={handleRemoveImage}
                      disabled={loading}
                      className="absolute top-2 right-2 z-10 p-1.5 bg-white/90 text-slate-500 hover:text-red-600 rounded-full border border-slate-200 shadow-sm transition-colors cursor-pointer"
                      aria-label="ลบรูปภาพ"
                    >
                      <X className="h-4 w-4" />
                    </button>
                    <img
                      src={imagePreview}
                      alt="ตัวอย่างรูปเส้นทาง"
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
                    <p className="text-xs text-slate-400">
                      รองรับไฟล์ PNG, JPG, JPEG
                    </p>
                  </div>
                )}
              </div>
            </div>

          </section>

          {/* Submit Action Buttons */}
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => router.push("/dashboard")}
              disabled={loading}
              className="w-1/3 py-3 font-semibold text-sm border border-slate-200 hover:bg-slate-100 rounded-xl transition-colors text-slate-700 disabled:opacity-50 cursor-pointer"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={loading}
              className="w-2/3 py-3 font-semibold text-sm text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition-colors flex items-center justify-center gap-2 shadow-sm disabled:opacity-50 cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  กำลังบันทึก...
                </>
              ) : (
                "บันทึกการวิ่ง"
              )}
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}
