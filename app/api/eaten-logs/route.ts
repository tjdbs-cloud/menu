import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getSeoulTodayDate, getSeoulYesterdayDate } from "@/lib/date/seoul";

export async function GET(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json(
      { error: "로그인이 필요합니다." },
      { status: 401 }
    );
  }

  const { searchParams } = new URL(request.url);
  const includeYesterday = searchParams.get("includeYesterday") === "true";

  const today = getSeoulTodayDate();
  const yesterday = getSeoulYesterdayDate();

  const { data, error } = await supabase
    .from("menu_eating_logs")
    .select("id, menu_id, eaten_on, created_at")
    .eq("eaten_on", today)
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  let yesterdayLogs: {
    id: string;
    menu_id: number;
    eaten_on: string;
    created_at: string;
  }[] = [];

  if (includeYesterday) {
    const { data: yData, error: yError } = await supabase
      .from("menu_eating_logs")
      .select("id, menu_id, eaten_on, created_at")
      .eq("eaten_on", yesterday)
      .order("created_at", { ascending: false });

    if (yError) {
      return NextResponse.json({ error: yError.message }, { status: 500 });
    }
    yesterdayLogs = yData ?? [];
  }

  return NextResponse.json({
    eatenLogs: data ?? [],
    yesterdayLogs,
    today,
    yesterday,
  });
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json(
      { error: "로그인이 필요합니다." },
      { status: 401 }
    );
  }

  let body: { menuId?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "잘못된 요청 형식입니다." },
      { status: 400 }
    );
  }

  const menuId = Number(body.menuId);
  if (!Number.isInteger(menuId) || menuId <= 0) {
    return NextResponse.json(
      { error: "유효한 메뉴 ID가 필요합니다." },
      { status: 400 }
    );
  }

  const today = getSeoulTodayDate();
  const { data, error } = await supabase
    .from("menu_eating_logs")
    .insert({
      user_id: user.id,
      menu_id: menuId,
    })
    .select("id, menu_id, eaten_on, created_at")
    .single();

  if (error) {
    if (error.code === "23505") {
      return NextResponse.json({
        ok: true,
        duplicate: true,
        today,
      });
    }
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    log: data,
    today,
  });
}

export async function DELETE(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json(
      { error: "로그인이 필요합니다." },
      { status: 401 }
    );
  }

  const { searchParams } = new URL(request.url);
  const menuIdParam = searchParams.get("menuId");
  const menuId = Number(menuIdParam);

  if (!Number.isInteger(menuId) || menuId <= 0) {
    return NextResponse.json(
      { error: "유효한 메뉴 ID가 필요합니다." },
      { status: 400 }
    );
  }

  const today = getSeoulTodayDate();
  const { error } = await supabase
    .from("menu_eating_logs")
    .delete()
    .eq("menu_id", menuId)
    .eq("eaten_on", today);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true, today });
}
