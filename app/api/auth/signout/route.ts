import { NextResponse } from 'next/server';
import { createClient } from '@/utils/supabase/server';

export async function POST(request: Request) {
  const supabase = await createClient();
  
  // ตรวจสอบว่าผู้ใช้งานมี Session หรือไม่ก่อนสั่ง SignOut
  const { data: { user } } = await supabase.auth.getUser();

  if (user) {
    await supabase.auth.signOut();
  }

  const url = new URL(request.url);
  return NextResponse.redirect(`${url.origin}/login`, {
    status: 303,
  });
}